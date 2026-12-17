#!/usr/bin/env python3
"""Valida contagens e campos mínimos dos JSON em data/. Uso: python3 scripts/validar.py"""
import json, pathlib, sys
base = pathlib.Path(__file__).resolve().parent.parent / "data"
esperado = {"compromissos": 129, "indicadores": 99, "secretarias": 12, "ppa": 23}
obrigatorios = {
    "compromissos": ["codigo", "titulo", "area", "secretaria", "secretaria_id", "funcao_ppa", "indicadores", "vinculo"],
    "indicadores": ["codigo", "pilar", "governabilidade", "secretaria"],
    "ppa": ["funcao_codigo", "funcao", "unidades", "compromissos", "indicadores_do_igma", "programa_e_acao_do_ppa"],
    "secretarias": ["id", "nome"],
}
falhas = []
for nome in ["projeto", "compromissos", "indicadores", "ppa", "secretarias"]:
    dados = json.loads((base / f"{nome}.json").read_text(encoding="utf-8"))
    if nome == "projeto":
        print(f"projeto.json: métricas {dados['metricas']}")
        continue
    print(f"{nome}.json: {len(dados)} registros" + (f" (esperado {esperado[nome]})" if nome in esperado else ""))
    if nome in esperado and len(dados) != esperado[nome]:
        falhas.append(f"{nome}: {len(dados)} != {esperado[nome]} esperado")
    codigos = [d.get("codigo") or d.get("id") or d.get("funcao_codigo") for d in dados]
    duplicados = sorted({c for c in codigos if c and codigos.count(c) > 1})
    if duplicados:
        falhas.append(f"{nome}: códigos duplicados {duplicados}")
    for i, item in enumerate(dados):
        faltando = [c for c in obrigatorios[nome] if item.get(c) in (None, "", [])]
        if faltando:
            falhas.append(f"{nome}[{i}]: faltam {faltando}")
if falhas:
    print("\nPENDÊNCIAS:"); [print(" -", f) for f in falhas]; sys.exit(1)
print("\nOK: contagens e campos mínimos conferem.")
