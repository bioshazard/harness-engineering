import asyncio

from starlette.applications import Starlette
from starlette.responses import JSONResponse
from starlette.testclient import TestClient


def test_lifespan_and_requests_share_context_but_reentry_is_fresh():
    observed = {}

    async def lifespan(app):
        observed["startup_loop"] = asyncio.get_running_loop()
        observed["startup_task"] = asyncio.current_task()
        yield
        observed["shutdown_loop"] = asyncio.get_running_loop()
        observed["shutdown_task"] = asyncio.current_task()

    app = Starlette(lifespan=lifespan)

    @app.route("/identity")
    async def identity(request):
        return JSONResponse(
            {
                "loop": id(asyncio.get_running_loop()),
                "task": id(asyncio.current_task()),
            }
        )

    client = TestClient(app)

    with client:
        first = client.get("/identity").json()
        second = client.get("/identity").json()

    assert first["loop"] == id(observed["startup_loop"])
    assert second["loop"] == id(observed["startup_loop"])
    assert observed["shutdown_loop"] is observed["startup_loop"]
    assert observed["shutdown_task"] is observed["startup_task"]

    first_context_loop = observed["startup_loop"]
    first_context_task = observed["startup_task"]

    with client:
        reentered = client.get("/identity").json()

    assert reentered["loop"] == id(observed["startup_loop"])
    assert observed["shutdown_loop"] is observed["startup_loop"]
    assert observed["shutdown_task"] is observed["startup_task"]
    assert observed["startup_loop"] is not first_context_loop
    assert observed["startup_task"] is not first_context_task

    outside_one = client.get("/identity").json()
    outside_two = client.get("/identity").json()
    assert outside_one["loop"] != outside_two["loop"]
