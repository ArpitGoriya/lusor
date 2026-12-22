from __future__ import annotations

import asyncio
import os
import sys

from google.adk.agents import Agent
from google.adk.runners import Runner
from google.adk.sessions import InMemorySessionService
from google.genai import types

from lusor_tools import (
    LusorRestClient,
    build_adk_function_tools,
    create_lusor_mcp_toolset,
    resolve_api_key,
)


def build_agent(client: LusorRestClient, api_key: str) -> tuple[Agent, object]:
    device_id = os.environ.get("LUSOR_DEVICE_ID")
    model = os.environ.get("ADK_MODEL", "gemini-2.5-flash")
    mcp_toolset = create_lusor_mcp_toolset(api_key)
    agent = Agent(
        model=model,
        name="lusor_mobile_agent",
        instruction=(
            "You control real iPhone and Android phones through Lusor MCP and direct Lusor REST tools. "
            "Report concise, verified answers."
        ),
        tools=[*build_adk_function_tools(client, default_device=device_id), mcp_toolset],
    )
    return agent, mcp_toolset


async def main() -> None:
    api_key = resolve_api_key()
    prompt = (
        sys.argv[1].strip()
        if len(sys.argv) > 1 and sys.argv[1].strip()
        else "List connected phones via Lusor, then read app://settings/general/about and report the software version."
    )

    with LusorRestClient(api_key) as client:
        agent, mcp_toolset = build_agent(client, api_key)
        session_service = InMemorySessionService()
        session = await session_service.create_session(app_name="lusor_adk", user_id="demo")
        runner = Runner(agent=agent, app_name="lusor_adk", session_service=session_service)
        content = types.Content(role="user", parts=[types.Part(text=prompt)])

        try:
            async for event in runner.run_async(
                user_id="demo",
                session_id=session.id,
                new_message=content,
            ):
                if event.is_final_response() and event.content and event.content.parts:
                    for part in event.content.parts:
                        if getattr(part, "text", None):
                            print(part.text)
        finally:
            close_fn = getattr(mcp_toolset, "close", None)
            if callable(close_fn):
                await close_fn()


if __name__ == "__main__":
    asyncio.run(main())
