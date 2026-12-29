# © 2024-2026 GETEC - Escola Politécnica da UFBA. Todos os direitos reservados. Veja o arquivo LICENSE.

"""Teste da tarefa de ortomosaico com um Storage de mentira, por HTTP de verdade."""

import asyncio
import json
import threading
from http.server import BaseHTTPRequestHandler, HTTPServer
from unittest.mock import MagicMock, patch

import numpy as np
import pytest
import rasterio

with patch("ultralytics.YOLO"):
    import ortho_job
    from ortho_processor import OrthoProcessor


@pytest.fixture
def storage():
    """Servidor que guarda na memória o que recebe por PUT."""
    files, states = {}, []

    class Handler(BaseHTTPRequestHandler):
        def do_GET(self):
            self.send_response(200 if self.path in files else 404)
            self.end_headers()
            self.wfile.write(files.get(self.path, b""))

        def do_PUT(self):
            files[self.path] = self.rfile.read(int(self.headers["Content-Length"]))
            if self.path == "/status":
                states.append(json.loads(files[self.path]))
            self.send_response(200)
            self.end_headers()

        def log_message(self, *args):
            pass

    server = HTTPServer(("127.0.0.1", 0), Handler)
    threading.Thread(target=server.serve_forever, daemon=True).start()
    base = f"http://127.0.0.1:{server.server_port}"
    task = {name: f"{base}/{name}" for name in ("source", "status", "annotated", "preview", "result")}
    yield files, states, {**task, "extension": ".tif", "contentType": "image/tiff"}
    server.shutdown()


def processor(boxes=()):
    """Processador cujo modelo devolve sempre as mesmas caixas."""
    with patch("ultralytics.YOLO"), patch("ortho_processor.YOLO"):
        proc = OrthoProcessor("modelo.pt")
    found = [MagicMock(xyxy=np.array([b]), cls=[0], conf=[0.9]) for b in boxes]
    proc.model = MagicMock(return_value=[MagicMock(boxes=found)], names={0: "C03"})
    return proc


def tiff(path, bands=3, value=120, size=1400, **options):
    """Cria um GeoTIFF de uma cor só."""
    data = np.full((bands, size, size), value, dtype=np.uint8)
    transform = rasterio.transform.from_origin(-38.5, -13.0, 1e-6, 1e-6)
    profile = {"driver": "GTiff", "crs": "EPSG:4326", **options}
    with rasterio.open(
        path, "w", width=size, height=size, count=bands, dtype="uint8", transform=transform, **profile
    ) as dst:
        dst.write(data)
    return path.read_bytes()


@pytest.mark.parametrize("options", [{}, {"driver": "COG"}])
def test_analisa_e_grava_o_resultado(storage, tmp_path, options):
    """Grava imagens, anomalias e andamento, inclusive em GeoTIFF otimizado."""
    files, states, task = storage
    files["/source"] = tiff(tmp_path / "a.tif", **options)
    assert ortho_job.run(task, processor([[100, 100, 200, 200]]))

    result = json.loads(files["/result"])["detections"]
    assert result and result[0]["class_name"] == "C03"
    assert files["/annotated"][:2] == b"II" and files["/annotated"] != files["/source"]
    assert files["/preview"][:2] == b"\xff\xd8"
    assert states[-1]["state"] == "done"
    assert [s["progress"] for s in states] == sorted(s["progress"] for s in states)


@pytest.mark.parametrize(
    "case,expected", [("cinza", "3 bandas"), ("corrompido", "TIFF ou JPG"), ("ausente", "de novo")]
)
def test_erro_chega_ao_usuario(storage, tmp_path, monkeypatch, case, expected):
    """Grava um motivo que a pessoa entende e nunca o endereço assinado."""
    monkeypatch.setattr(ortho_job.time, "sleep", lambda _: None)
    files, states, task = storage
    if case == "cinza":
        files["/source"] = tiff(tmp_path / "a.tif", bands=1)
    elif case == "corrompido":
        files["/source"] = b"isto nao e uma imagem"
    assert not ortho_job.run(task, processor())
    assert states[-1]["state"] == "error"
    assert expected in states[-1]["message"] and "http" not in states[-1]["message"]
    assert "/result" not in files


@pytest.mark.parametrize("value,calls", [(255, 1), (0, 1), (240, 5)])
def test_pula_so_o_fundo_liso(tmp_path, value, calls):
    """Não gasta tempo com fundo preto ou branco, mas analisa telhado claro."""
    tiff(tmp_path / "a.tif", value=value)
    proc = processor()
    asyncio.run(proc.process_ortho_async(str(tmp_path / "a.tif")))
    assert proc.model.call_count == calls


def test_cores_certas_no_modelo_na_previa_e_no_arquivo(tmp_path):
    """O modelo recebe BGR, e as imagens geradas mantêm o vermelho vermelho."""
    source, annotated, preview = (str(tmp_path / name) for name in ("a.tif", "b.tif", "c.jpg"))
    tiff(tmp_path / "a.tif")
    with rasterio.open(source, "r+") as dst:
        dst.write(np.zeros((1400, 1400), dtype=np.uint8), 2)
        dst.write(np.zeros((1400, 1400), dtype=np.uint8), 3)
    proc = processor([[600, 600, 700, 700]])
    detections = asyncio.run(proc.process_ortho_async(source))
    assert all(call.args[0][0, 0].tolist() == [0, 0, 120] for call in proc.model.call_args_list[:2])

    proc.save_annotated_ortho(source, annotated, detections)
    with rasterio.open(annotated) as src:
        data = src.read()
    assert data[:, 0, 0].tolist() == [120, 0, 0]
    assert data[0].max() == 255  # marcação em vermelho
    assert ((data[2] > 200) & (data[0] < 50)).sum() == 0  # e não em azul
    proc.generate_preview(source, preview, detections)
    with rasterio.open(preview) as src:
        red, green, blue = src.read()[:, 5, 5]
    assert red > 100 and green < 20 and blue < 20
