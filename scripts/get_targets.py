import json
import urllib.request

req = urllib.request.Request("http://127.0.0.1:9222/json/list", headers={"Host": "localhost:9222"})
try:
    with urllib.request.urlopen(req) as response:
        data = response.read().decode()
        print(data)
except Exception as e:
    print(e)
