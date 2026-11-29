import json
import urllib.request


def charge(card, cents):
    request = urllib.request.Request(
        "https://api.example.test/charges",
        data=json.dumps({"card": card, "cents": cents}).encode(),
        method="POST",
    )
    with urllib.request.urlopen(request) as response:
        return json.load(response)
