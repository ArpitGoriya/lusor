from __future__ import annotations

import asyncio
import os
import sys

from pydantic_ai import Agent

from lusor_tools import (
    LusorRestClient,
    build_lusor_tools,
    create_lusor_mcp_server,
    resolve_api_key,
)


async def main() -> None:
    api_key = resolve_api_key()
    model = os.environ.get("PYDANTIC_AI_MODEL", "openai:gpt-4o-mini")
    device_id = os.environ.get("LUSOR_DEVICE_ID")
    prompt = (
        sys.argv[1].strip()
        if len(sys.argv) > 1 and sys.argv[1].strip()
        else "List connected phones via Lusor, then read app://settings/general/about and report the software version."
    )

    mcp_toolset = create_lusor_mcp_server(api_key)
    with LusorRestClient(api_key) as client:
        agent = Agent(
            model,
            instructions=(
                "You control real iPhone and Android phones through Lusor MCP and direct Lusor REST tools. "
                "Report concise, verified answers."
            ),
            tools=build_lusor_tools(client, default_device=device_id),
            toolsets=[mcp_toolset],
        )
        async with agent:
            result = await agent.run(prompt)
            print(result.output)


if __name__ == "__main__":
    asyncio.run(main())
