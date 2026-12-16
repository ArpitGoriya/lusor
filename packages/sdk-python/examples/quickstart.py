"""Read an app screen, list an app's known screens, and run a task on your phone.

    LUSOR_API_KEY=... python examples/quickstart.py

Set LUSOR_BASE_URL to send the requests somewhere other than https://api.lusor.ai.
"""

import os

from lusor import Lusor

lusor = Lusor(
    api_key=os.environ["LUSOR_API_KEY"], base_url=os.environ.get("LUSOR_BASE_URL")
)

about = lusor.scrape(
    "app://settings/general/about",
    formats=[
        "markdown",
        {
            "type": "json",
            "schema": {"type": "object", "properties": {"version": {"type": "string"}}},
        },
    ],
)
print(about.markdown)
print("version:", about.json["version"])

screens = lusor.map("app://settings", search="about", limit=10)
for link in screens.links:
    print(link.title, link.url)

task = lusor.agent(
    prompt="What iOS version is this iPhone on?",
    schema={"type": "object", "properties": {"version": {"type": "string"}}},
)
print(task.status, task.data)
