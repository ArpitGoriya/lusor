from __future__ import annotations

import os
import sys

from strands import Agent

from lusor_tools import (
    LusorRestClient,
    build_strands_tools,
    create_lusor_mcp_client,
    resolve_api_key,
)


def main() -> None:
    api_key = resolve_api_key()
    device_id = os.environ.get("LUSOR_DEVICE_ID")
    prompt = (
        sys.argv[1].strip()
        if len(sys.argv) > 1 and sys.argv[1].strip()
        else "List connected phones via Lusor, then read app://settings/general/about and report the software version."
    )

    mcp_client = create_lusor_mcp_client(api_key)
    with LusorRestClient(api_key) as client, mcp_client:
        mcp_tools = mcp_client.list_tools_sync()
        direct_tools = build_strands_tools(client, default_device=device_id)
        agent = Agent(
            tools=[*direct_tools, *mcp_tools],
            system_prompt=(
                "You control real iPhone and Android phones through Lusor MCP and direct Lusor REST tools. "
                "Report concise, verified answers."
            ),
        )
        print(agent(prompt))


if __name__ == "__main__":
    main()
