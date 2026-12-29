# © 2024-2026 GETEC - Escola Politécnica da UFBA. Todos os direitos reservados. Veja o arquivo LICENSE.

"""Análise de ortomosaicos: detecção em partes, coordenadas geográficas e imagens marcadas."""

import gc
import shutil

import cv2
import numpy as np
import rasterio
import rasterio.errors
from rasterio.windows import Window
from shapely.geometry import box
from ultralytics import YOLO


class OrthoError(Exception):
    """Problema no arquivo, com uma mensagem que pode ser mostrada ao usuário."""


def _is_blank(data):
    """Indica se a parte é só fundo preto ou branco, fora da área fotografada."""
    return np.mean(data) < 1.0 or (data.dtype == np.uint8 and data.min() >= 250)


def _to_uint8(data):
    """Transforma em 8 bits por canal, esticando o contraste; imagens que já são 8 bits não mudam."""
    if data.dtype == np.uint8:
        return data
    return ((data - data.min()) / (data.max() - data.min() + 1e-5) * 255).astype(np.uint8)


class OrthoProcessor:
    """Aplica o modelo de detecção a ortomosaicos grandes demais para analisar de uma vez."""

    def __init__(self, model_path, tile_size=1024, overlap=250):
        """Carrega o modelo.

        `tile_size` e `overlap` são em pixels: a sobreposição evita que um defeito na borda
        de uma parte seja cortado ao meio.
        """
        self.model = YOLO(model_path, task="detect")
        self.tile_size = tile_size
        self.overlap = overlap

    def _draw_on_image(self, img, detections_in_tile, offset_x=0, offset_y=0, scale=1.0, is_full_res=False):
        """Desenha as caixas e os rótulos na própria imagem recebida."""
        res_multiplier = 4.0 if is_full_res else 1.0
        for d in detections_in_tile:
            pb = d["pixel_box"]
            x1, y1 = int((pb["x1"] - offset_x) * scale), int((pb["y1"] - offset_y) * scale)
            x2, y2 = int((pb["x2"] - offset_x) * scale), int((pb["y2"] - offset_y) * scale)
            label = f"{d['class_name']} {d['confidence']:.2f}"
            color, thickness = (0, 0, 255), max(2, int(6 * scale * res_multiplier))
            cv2.rectangle(img, (x1, y1), (x2, y2), color, thickness)
            font_scale, font_thickness = 1.2 * scale * res_multiplier, max(1, int(3 * scale * res_multiplier))
            (w, h), _ = cv2.getTextSize(label, cv2.FONT_HERSHEY_SIMPLEX, font_scale, font_thickness)
            cv2.rectangle(img, (x1, y1 - h - 20), (x1 + w, y1), color, -1)
            cv2.putText(
                img, label, (x1, y1 - 10), cv2.FONT_HERSHEY_SIMPLEX, font_scale, (255, 255, 255), font_thickness
            )
        return img

    def save_annotated_ortho(self, input_path, output_path, detections):
        """Grava uma cópia do ortomosaico com as marcações.

        Altera só a região de cada anomalia, sem abrir a imagem inteira na memória.
        """
        if not detections:
            shutil.copy(input_path, output_path)
            return
        print("[IA] Gerando ortomosaico anotado...")
        shutil.copy(input_path, output_path)
        with rasterio.open(input_path) as src:
            # O GeoTIFF otimizado (COG) só aceita alteração com esta autorização
            options = {"IGNORE_COG_LAYOUT_BREAK": "YES"} if src.driver == "GTiff" else {}
        with rasterio.open(output_path, "r+", **options) as dst:
            for d in detections:
                pb = d["pixel_box"]
                margin = 100
                x1, y1 = max(0, int(pb["x1"]) - margin), max(0, int(pb["y1"]) - margin)
                x2, y2 = min(dst.width, int(pb["x2"]) + margin), min(dst.height, int(pb["y2"]) + margin)
                win = Window(x1, y1, x2 - x1, y2 - y1)
                img_data = dst.read([1, 2, 3], window=win)
                img_data = _to_uint8(img_data)
                img = np.moveaxis(img_data, 0, -1).copy()
                self._draw_on_image(img, [d], offset_x=x1, offset_y=y1, is_full_res=True)
                dst.write(np.moveaxis(img, -1, 0), [1, 2, 3], window=win)
                del img_data, img
                gc.collect()

    def generate_preview(self, tiff_path, output_path, detections, max_dim=2048):
        """Grava um JPG reduzido e marcado, leve o bastante para abrir no navegador."""
        print("[IA] Gerando pré-visualização...")
        with rasterio.open(tiff_path) as src:
            scale = max_dim / max(src.width, src.height)
            if scale > 1.0:
                scale = 1.0
            new_w, new_h = int(src.width * scale), int(src.height * scale)
            img_data = src.read([1, 2, 3], out_shape=(3, new_h, new_w), resampling=rasterio.enums.Resampling.bilinear)
            img_data = _to_uint8(img_data)
            img = np.moveaxis(img_data, 0, -1).copy()
            if detections:
                self._draw_on_image(img, detections, scale=scale)
            cv2.imwrite(output_path, img, [int(cv2.IMWRITE_JPEG_QUALITY), 75])
            del img_data, img
            gc.collect()

    def _apply_nms(self, detections, iou_threshold=0.3):
        """Remove marcações repetidas, mantendo a de maior confiança (supressão não máxima)."""
        if not detections:
            return []
        boxes = [
            box(d["pixel_box"]["x1"], d["pixel_box"]["y1"], d["pixel_box"]["x2"], d["pixel_box"]["y2"])
            for d in detections
        ]
        sorted_indices = sorted(range(len(detections)), key=lambda i: detections[i]["confidence"], reverse=True)
        final_indices = []
        while sorted_indices:
            current = sorted_indices.pop(0)
            final_indices.append(current)
            remaining_indices = []
            for i in sorted_indices:
                union = boxes[current].union(boxes[i]).area
                iou = boxes[current].intersection(boxes[i]).area / union if union > 0 else 0
                if iou < iou_threshold:
                    remaining_indices.append(i)
            sorted_indices = remaining_indices
        return [detections[i] for i in final_indices]

    async def process_ortho_async(self, tiff_path, on_progress=None):
        """Detecta as anomalias do ortomosaico e calcula a posição geográfica de cada uma.

        `on_progress`, opcional, é uma função assíncrona que recebe a etapa atual e o andamento, de 0 a 100.
        """
        raw_detections = []
        try:
            src = rasterio.open(tiff_path)
        except rasterio.errors.RasterioIOError as e:
            raise OrthoError("Não foi possível abrir o arquivo. Envie um TIFF ou JPG válido.") from e
        with src:
            if src.count < 3:
                raise OrthoError("O ortomosaico precisa ser colorido, com 3 bandas (vermelho, verde e azul).")
            w, h, transform = src.width, src.height, src.transform
            print(f"[IA] Processando {w}x{h} pixels.")

            # Imagem inteira reduzida: encontra os defeitos grandes
            if on_progress:
                await on_progress("Analisando a imagem inteira...", 3)
            global_sz = 2048
            img_data = src.read(
                [1, 2, 3], out_shape=(3, global_sz, global_sz), resampling=rasterio.enums.Resampling.bilinear
            )
            img_data = _to_uint8(img_data)
            res = self.model(np.moveaxis(img_data, 0, -1), imgsz=global_sz, conf=0.15, verbose=False)
            if res and res[0].boxes:
                sx, sy = w / global_sz, h / global_sz
                for b in res[0].boxes:
                    x1, y1, x2, y2 = map(float, b.xyxy[0])
                    raw_detections.append(
                        {
                            "class_name": self.model.names[int(b.cls[0])],
                            "confidence": float(b.conf[0]),
                            "pixel_box": {"x1": x1 * sx, "y1": y1 * sy, "x2": x2 * sx, "y2": y2 * sy},
                            "source": "global",
                        }
                    )
            del img_data
            gc.collect()

            # Em partes, na resolução original: encontra os defeitos pequenos
            step = self.tile_size - self.overlap
            x_steps = list(range(0, w, step))
            y_steps = list(range(0, h, step))
            total = len(x_steps) * len(y_steps)
            count = 0

            for y in y_steps:
                for x in x_steps:
                    count += 1
                    if count % 10 == 0 and on_progress:
                        await on_progress(
                            f"Analisando os detalhes: parte {count} de {total}", 5 + int(85 * count / total)
                        )

                    win = Window(x, y, min(self.tile_size, w - x), min(self.tile_size, h - y))
                    img_data = src.read([1, 2, 3], window=win)
                    if _is_blank(img_data):
                        continue
                    img_data = _to_uint8(img_data)
                    tile_img = np.moveaxis(img_data, 0, -1)
                    if tile_img.shape[0] != self.tile_size or tile_img.shape[1] != self.tile_size:
                        pad = np.zeros((self.tile_size, self.tile_size, 3), dtype=np.uint8)
                        pad[: tile_img.shape[0], : tile_img.shape[1], :] = tile_img
                        tile_img = pad
                    res = self.model(tile_img, imgsz=self.tile_size, conf=0.20, verbose=False)
                    if res and res[0].boxes:
                        for b in res[0].boxes:
                            x1, y1, x2, y2 = map(float, b.xyxy[0])
                            raw_detections.append(
                                {
                                    "class_name": self.model.names[int(b.cls[0])],
                                    "confidence": float(b.conf[0]),
                                    "pixel_box": {"x1": x + x1, "y1": y + y1, "x2": x + x2, "y2": y + y2},
                                    "source": "tile",
                                }
                            )
                    del img_data, tile_img
                    gc.collect()

            if on_progress:
                await on_progress("Reunindo as anomalias encontradas...", 90)
            filtered = self._apply_nms(raw_detections)
            final = []
            for d in filtered:
                pb = d["pixel_box"]
                lon1, lat1 = transform * (pb["x1"], pb["y1"])
                lon2, lat2 = transform * (pb["x2"], pb["y2"])
                d["geo_box"] = {"lat1": lat1, "lon1": lon1, "lat2": lat2, "lon2": lon2}
                d["center"] = {"lat": (lat1 + lat2) / 2, "lon": (lon1 + lon2) / 2}
                final.append(d)
        return final
