from __future__ import annotations

import asyncio
import os
import sys

from autogen_agentchat.agents import AssistantAgent
from autogen_ext.models.openai import OpenAIChatCompletionClient

from lusor_tools import (
    LusorRestClient,
    build_autogen_tools,
    create_lusor_mcp_workbench,
    resolve_api_key,
)


async def main() -> None:
    api_key = resolve_api_key()
    model_name = os.environ.get("OPENAI_MODEL", "gpt-4o-mini")
    device_id = os.environ.get("LUSOR_DEVICE_ID")
    prompt = (
        sys.argv[1].strip()
        if len(sys.argv) > 1 and sys.argv[1].strip()
        else "List connected phones via Lusor, then read app://settings/general/about and report the software version."
    )

    model_client = OpenAIChatCompletionClient(model=model_name)
    try:
        async with create_lusor_mcp_workbench(api_key) as workbench:
            with LusorRestClient(api_key) as client:
                agent = AssistantAgent(
                    name="lusor_mobile_assistant",
                    model_client=model_client,
                    tools=build_autogen_tools(client, default_device=device_id),
                    workbench=workbench,
                    system_message=(
                        "You control real iPhone and Android phones through Lusor MCP and direct Lusor REST tools. "
                        "Report concise, verified answers."
                    ),
                )
                result = await agent.run(task=prompt)
                if result.messages:
                    print(result.messages[-1].content)
    finally:
        await model_client.close()


if __name__ == "__main__":
    asyncio.run(main())
