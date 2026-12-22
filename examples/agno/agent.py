from __future__ import annotations

import asyncio
import os
import sys

from agno.agent import Agent
from agno.models.openai import OpenAIChat

from lusor_tools import (
    LusorRestClient,
    LusorTools,
    create_lusor_mcp_tools,
    resolve_api_key,
)


async def main() -> None:
    api_key = resolve_api_key()
    model_id = os.environ.get("OPENAI_MODEL", "gpt-4o-mini")
    device_id = os.environ.get("LUSOR_DEVICE_ID")
    prompt = (
        sys.argv[1].strip()
        if len(sys.argv) > 1 and sys.argv[1].strip()
        else "List connected phones via Lusor, then read app://settings/general/about and report the software version."
    )

    mcp_tools = create_lusor_mcp_tools(api_key)
    await mcp_tools.connect()
    try:
        with LusorRestClient(api_key) as client:
            agent = Agent(
                model=OpenAIChat(id=model_id),
                instructions=(
                    "You control real iPhone and Android phones through Lusor MCP and direct Lusor REST tools. "
                    "Report concise, verified answers."
                ),
                tools=[LusorTools(client, default_device=device_id), mcp_tools],
            )
            response = await agent.arun(prompt)
            print(response.content)
    finally:
        await mcp_tools.close()


if __name__ == "__main__":
    asyncio.run(main())
