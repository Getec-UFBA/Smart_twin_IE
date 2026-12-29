# © 2024-2026 GETEC - Escola Politécnica da UFBA. Todos os direitos reservados. Veja o arquivo LICENSE.

"""Converte o modelo principal de PyTorch (.pt) para ONNX, que roda mais rápido em CPU."""

import os

from ultralytics import YOLO

script_dir = os.path.dirname(os.path.realpath(__file__))
BEST_MODEL_PT = os.path.join(script_dir, "models/best (3).pt")
BEST_MODEL_ONNX = os.path.join(script_dir, "models/best.onnx")


def export():
    """Gera o arquivo .onnx a partir do .pt principal."""
    print(f"--- Iniciando exportação do modelo {BEST_MODEL_PT} para ONNX ---")
    if os.path.exists(BEST_MODEL_PT):
        model = YOLO(BEST_MODEL_PT)
        # O YOLO grava o .onnx na mesma pasta do .pt, com o mesmo nome
        model.export(format="onnx", imgsz=1024, simplify=True)
        print("--- Exportação concluída com sucesso ---")
    else:
        print(f"--- Erro: O modelo {BEST_MODEL_PT} não foi encontrado. ---")


if __name__ == "__main__":
    export()
