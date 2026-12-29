# © 2024-2026 GETEC - Escola Politécnica da UFBA. Todos os direitos reservados. Veja o arquivo LICENSE.

"""Caminhos dos modelos, usados pelo serviço e pela tarefa de ortomosaico."""

import os

script_dir = os.path.dirname(os.path.realpath(__file__))

# O ONNX, quando existe, é mais rápido em CPU
ONNX_MODEL = os.path.join(script_dir, "models/best.onnx")
PT_MODEL = os.path.join(script_dir, "models/best (3).pt")
BEST_MODEL_PATH = os.getenv("BEST_MODEL_PATH", ONNX_MODEL if os.path.exists(ONNX_MODEL) else PT_MODEL)
LAST_MODEL_PATH = os.getenv("LAST_MODEL_PATH", os.path.join(script_dir, "models/last (2).pt"))
