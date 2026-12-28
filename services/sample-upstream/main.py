"""A small upstream API for exercising the gateway. Development only."""

import asyncio

from fastapi import FastAPI, Request, Response

app = FastAPI(title="GateFlow sample upstream")


@app.get("/products")
def products():
    return [{"id": 1, "name": "Keyboard"}, {"id": 2, "name": "Monitor"}]


@app.api_route("/echo/{rest:path}", methods=["GET", "POST", "PUT", "PATCH", "DELETE"])
async def echo(rest: str, request: Request):
    """Returns what arrived, to show what the gateway actually forwards."""
    return {
        "method": request.method,
        "path": request.url.path,
        "query": request.url.query,
        "headers": dict(request.headers),
        "body": (await request.body()).decode(errors="replace"),
    }


@app.get("/slow")
async def slow(ms: int = 1000):
    await asyncio.sleep(min(ms, 60_000) / 1000)
    return {"waited_ms": ms}


@app.get("/status/{code}")
def status(code: int):
    return Response(status_code=code if 200 <= code <= 599 else 400)
