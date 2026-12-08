import requests


class ApiClient:
    def __init__(self, base_url, token=None):
        self.base_url = base_url.rstrip("/")
        self.session = requests.Session()
        if token:
            self.session.headers["Authorization"] = f"Bearer {token}"

    def get(self, path):
        return self.session.get(self.base_url + path, timeout=10)

    def post(self, path, json):
        return self.session.post(self.base_url + path, json=json, timeout=10)

    def delete(self, path):
        return self.session.delete(self.base_url + path, timeout=10)
