import pytest
from fastapi.testclient import TestClient

import app.db.session as db_session
import app.models  # noqa: F401
from app.main import app
from app.services.cache import cache_service
from app.services.metrics import metrics_store


@pytest.fixture()
def client(tmp_path):
    db_url = f"sqlite:///{tmp_path / 'test.db'}"
    db_session.configure_database(db_url)
    db_session.Base.metadata.drop_all(bind=db_session.engine)
    db_session.Base.metadata.create_all(bind=db_session.engine)
    cache_service.force_memory()
    metrics_store.reset()
    with TestClient(app) as test_client:
        yield test_client


def register(client, username, role="reader", password="password123"):
    return client.post(
        "/api/v1/auth/register",
        json={"username": username, "password": password, "role": role},
    )


def login(client, username, password="password123"):
    response = client.post("/api/v1/auth/login", json={"username": username, "password": password})
    assert response.status_code == 200, response.text
    return response.json()["access_token"], response.json()["user"]


def auth_headers(token):
    return {"Authorization": f"Bearer {token}"}
