"""JSON representation of the SplitLang symbol table persisted by the web API."""

import json
from decimal import Decimal

from backend.compiler import ast_nodes


SYMBOL_TYPES = {
    node.__name__: node
    for node in (
        ast_nodes.TypedValue,
        ast_nodes.SplitNode,
        ast_nodes.MoneyLit,
        ast_nodes.ScalarLit,
        ast_nodes.PercentLit,
        ast_nodes.SetLit,
        ast_nodes.AllMembersLit,
        ast_nodes.VarRef,
        ast_nodes.UnaryNeg,
        ast_nodes.BinaryOp,
    )
}


def _encode(value):
    if isinstance(value, Decimal):
        return {"$type": "Decimal", "value": str(value)}
    name = type(value).__name__
    if SYMBOL_TYPES.get(name) is type(value):
        return {"$type": name, "fields": vars(value)}
    raise TypeError(f"Unsupported SplitLang symbol: {name}")


def _decode(value):
    name = value.get("$type")
    if name is None:
        return value
    if name == "Decimal":
        return Decimal(value["value"])
    fields = value["fields"]
    if name == "TypedValue":
        fields["kind"] = ast_nodes.ValueType(fields["kind"])
    return SYMBOL_TYPES[name](**fields)


def encode_symbols(ctx: ast_nodes.ExecutionContext) -> str:
    return json.dumps({"env": ctx.env, "rules": ctx.rules}, default=_encode)


def decode_symbols(payload: str | None) -> tuple[dict, dict]:
    if payload is None:
        return {}, {}
    table = json.loads(payload, object_hook=_decode)
    return table["env"], table["rules"]
