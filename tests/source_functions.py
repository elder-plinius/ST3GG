"""Load product functions without starting optional UI servers.

The original AST bodies are executed unchanged, with explicitly supplied imports.
This is needed because importing webui/app starts framework/UI setup.
"""
import ast
from pathlib import Path


def load_functions(filename, names, namespace):
    tree = ast.parse(Path(filename).read_text())
    functions = []
    for node in ast.walk(tree):
        if isinstance(node, (ast.FunctionDef, ast.AsyncFunctionDef)) and node.name in names:
            functions.append(node)
    assert {node.name for node in functions} == set(names)
    code = ast.Module(body=functions, type_ignores=[])
    exec(compile(code, filename, 'exec'), namespace)
    return namespace
