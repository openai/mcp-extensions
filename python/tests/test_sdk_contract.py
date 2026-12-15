"""Public SDK behavior exercised with explicit requests and controlled peers."""

from __future__ import annotations

from types import SimpleNamespace
from typing import Annotated, Any, Literal

import pytest
from mcp import Client
from mcp.client import advertise
from mcp.server.elicitation import AcceptedElicitation, CancelledElicitation, DeclinedElicitation
from mcp.server.mcpserver import MCPServer
from mcp.server.mcpserver.context import Context
from mcp_types import (
    CallToolResult,
    ClientCapabilities,
    ElicitResult,
    InitializeResult,
    InputRequiredResult,
    Resource,
    ResourceLink,
)
from pydantic import (
    AliasChoices,
    AliasPath,
    BaseModel,
    ConfigDict,
    Field,
    ValidationError,
    field_validator,
)

from openai_mcp_extensions import (
    OpenAIDeepLinkEntrypointInput,
    OpenAIExtensions,
    OpenAIGlobalEntrypoint,
    OpenAIMentionSearchResult,
    OpenAIMentions,
    OpenAISettings,
    OpenAIUiResourceMetadata,
    OpenAIUiToolMetadata,
    accept_options_field,
    get_resource_path,
)
from openai_mcp_extensions.form import elicit_form_legacy, request_form_input, resource_input
from openai_mcp_form_protocol import FormField, FormSchema


@pytest.fixture
def anyio_backend() -> str:
    return "asyncio"


def test_mention_capability_omits_absent_hint() -> None:
    mentions = OpenAIMentions()
    mentions.search(lambda _params, _ctx: OpenAIMentionSearchResult(items=[]))
    assert mentions.settings() == {"searchTool": "search_mentions"}


def test_ui_metadata_omits_unset_fields() -> None:
    ui = OpenAIUiToolMetadata(entrypoints=[OpenAIGlobalEntrypoint()])
    assert ui.to_meta() == {"openai/ui": {"entrypoints": [{"type": "global"}]}}
    assert OpenAIUiResourceMetadata().to_meta() == {"openai/ui": {}}
    resource = OpenAIUiResourceMetadata(permissions={"loopbackNetwork": {}})
    assert resource.to_meta() == {"openai/ui": {"permissions": {"loopbackNetwork": {}}}}
    assert OpenAIUiResourceMetadata(permissions={}).to_meta()["openai/ui"]["permissions"] == {}


def test_form_schema_omits_absent_groups_and_accept_options() -> None:
    schema = FormSchema[FormField](type="object", properties={})
    payload = schema.model_dump(by_alias=True)
    assert "x-openai-groups" not in payload
    assert "x-openai-accept-options-property" not in payload
    assert FormSchema[FormField].model_validate(payload) == schema


def test_url_entrypoint_preserves_patterns_and_full_url() -> None:
    metadata = {"entrypoints": [{"type": "deepLink", "patterns": ["https://docs.example.com/doc/*"]}]}
    assert OpenAIUiToolMetadata.model_validate(metadata).model_dump(
        by_alias=True, exclude_none=True
    ) == metadata
    url = "https://docs.example.com/doc/42?view=full#notes"
    assert OpenAIDeepLinkEntrypointInput(url=url).url == url
    for invalid in ("/doc/42", "https://", "https://bad host"):
        with pytest.raises(ValidationError):
            OpenAIDeepLinkEntrypointInput(url=invalid)


def test_resource_paths_allow_unrelated_metadata_but_reject_bad_paths() -> None:
    assert get_resource_path() is None
    assert get_resource_path({"future": True}) is None
    assert (
        get_resource_path({"openai/resource": {"path": "/workspace/drawing.stl", "future": True}})
        == "/workspace/drawing.stl"
    )
    with pytest.raises(ValidationError):
        get_resource_path({"openai/resource": {"path": 1}})


@pytest.mark.anyio
@pytest.mark.parametrize("asynchronous", [False, True])
async def test_mentions_contribute_tools_and_preserve_handler_results(asynchronous: bool) -> None:
    extensions = OpenAIExtensions()
    assert extensions.tools() == ()
    calls: list[tuple[str, Any]] = []

    def search(params: Any, context: Any) -> OpenAIMentionSearchResult:
        calls.append((params.query, context))
        return OpenAIMentionSearchResult(
            items=[ResourceLink(uri="cad://bolt", name="Bolt")]
        )

    async def async_search(params: Any, context: Any) -> OpenAIMentionSearchResult:
        return search(params, context)

    extensions.mentions.search(async_search if asynchronous else search)
    assert extensions.mentions.settings() == {"searchTool": "search_mentions"}
    server = MCPServer("mentions", extensions=[extensions])
    async with Client(server, raise_exceptions=True) as client:
        tools = (await client.list_tools()).tools
        tool = next(tool for tool in tools if tool.name == "search_mentions")
        assert tool.meta["openai/extensions"] == {"mentions/search": {}}
        assert "ui" not in tool.meta
        assert tool.annotations is None
        result = await client.call_tool("search_mentions", {"query": "bolt"})
        assert [query for query, _context in calls] == ["bolt"]
        assert result.structured_content == {
            "items": [{"type": "resource_link", "uri": "cad://bolt", "name": "Bolt"}]
        }
        extensions.mentions.search(lambda _params, _ctx: OpenAIMentionSearchResult(items=[]))
        assert (
            await client.call_tool("search_mentions", {"query": "bolt"})
        ).structured_content == result.structured_content


class Preferences(BaseModel):
    model_config = ConfigDict(extra="forbid")
    units: Literal["mm", "in"] = Field(title="Units")
    show_grid: bool = Field(alias="showGrid", title="Grid")


@pytest.mark.anyio
async def test_settings_read_and_partial_update_preserve_aliases_and_other_values() -> None:
    settings = OpenAISettings(schema=Preferences)
    values = Preferences(units="mm", showGrid=True)
    updates: list[dict[str, Any]] = []

    @settings.read
    def read(_context: Any) -> Preferences:
        return values

    @settings.update
    async def update(set: dict[str, Any], _context: Any) -> Preferences:
        nonlocal values
        updates.append(set)
        current = values.model_dump()
        current.update(set)
        values = Preferences.model_validate(current, by_name=True)
        return values

    server = MCPServer("settings", extensions=[settings])
    assert updates == []
    async with Client(server, raise_exceptions=True) as client:
        assert client.server_capabilities.extensions["openai/settings"] == {
            "readTool": "settings.read",
            "updateTool": "settings.update",
        }
        result = await client.call_tool("settings.read", {})
        assert result.structured_content["values"] == {"units": "mm", "showGrid": True}
        assert result.structured_content["schema"]["additionalProperties"] is False
        result = await client.call_tool("settings.update", {"set": {"showGrid": False}})
        assert updates == [{"show_grid": False}]
        assert result.structured_content == {"values": {"units": "mm", "showGrid": False}}
        for invalid in [{}, {"showGrid": "false"}, {"unknown": True}]:
            result = await client.call_tool("settings.update", {"set": invalid})
            assert result.is_error is True
        assert updates == [{"show_grid": False}]


def test_settings_require_handlers_and_reject_schema_defaults() -> None:
    with pytest.raises(ValueError, match="both settings"):
        OpenAISettings(schema=Preferences).tools()

    class WithDefault(BaseModel):
        grid: bool = Field(default=True, title="Grid")

    with pytest.raises(ValueError, match="defaults"):
        OpenAISettings(schema=WithDefault)


class PartForm(BaseModel):
    name: str = Field(min_length=1)
    quantity: int = Field(ge=1)
    source: str = Field(
        json_schema_extra={
            "format": "uri",
            **resource_input(options=[Resource(uri="file:///drawing.stl", name="Drawing")]),
        }
    )


def form_context(reply: ElicitResult) -> tuple[Any, list[dict[str, Any]]]:
    calls: list[dict[str, Any]] = []

    async def send_request(request: Any, _result_type: Any, **_kwargs: Any) -> ElicitResult:
        calls.append(request.model_dump(by_alias=True, exclude_none=True, mode="json"))
        return reply

    return SimpleNamespace(
        client_capabilities=ClientCapabilities.model_validate(
            {
                "elicitation": {"form": {}},
                "extensions": {"openai/elicitation": {"form": {}}},
            }
        ),
        session=SimpleNamespace(send_request=send_request),
        request_context=SimpleNamespace(request_id="tool-1"),
        protocol_version="2025-11-25",
        input_responses=None,
    ), calls


@pytest.mark.anyio
async def test_legacy_form_rejects_modern_protocol() -> None:
    context, calls = form_context(ElicitResult(action="cancel"))
    context.protocol_version = "2026-07-28"
    with pytest.raises(ValueError, match="request_form_input"):
        await elicit_form_legacy(context, message="Name the part", schema=PartForm)
    assert not calls


@pytest.mark.anyio
async def test_legacy_mentions_preserve_hint_and_other_capabilities() -> None:
    mentions = OpenAIMentions(search_hint="parts")
    mentions.search(lambda _params, _ctx: OpenAIMentionSearchResult(items=[]))

    async def initialize(_ctx: Any) -> dict[str, Any]:
        return {
            "protocolVersion": "2025-11-25",
            "serverInfo": {"name": "parts", "version": "1"},
            "capabilities": {"experimental": {"other": {}}},
        }

    ctx: Any = SimpleNamespace(method="initialize")
    result = await mentions.advertise_legacy_capability(ctx, initialize)
    assert isinstance(result, InitializeResult)
    assert result.capabilities.experimental == {
        "other": {},
        "openai/mentions": {"searchTool": "search_mentions", "searchHint": "parts"},
    }


@pytest.mark.anyio
async def test_submit_buttons_use_field_alias_and_literal_order() -> None:
    class Approval(BaseModel):
        mode: Annotated[Literal["once", "always"], Field(alias="action")] = accept_options_field(
            always="Always allow", once="Allow once"
        )

    ctx, calls = form_context(ElicitResult(action="accept", content={"action": "once"}))
    result = await elicit_form_legacy(ctx, message="Allow?", schema=Approval)
    assert isinstance(result, AcceptedElicitation) and result.data.mode == "once"
    form = calls[0]["params"]["requestedSchema"]
    assert form["x-openai-accept-options-property"] == "action"
    assert form["required"] == ["action"]
    assert form["properties"]["action"]["oneOf"] == [
        {"const": "once", "title": "Allow once"},
        {"const": "always", "title": "Always allow"},
    ]


@pytest.mark.anyio
@pytest.mark.parametrize("content,expected", [({}, None), ({"mode": ""}, "")])
async def test_optional_submit_action_preserves_empty_value(
    content: dict[str, str], expected: str | None
) -> None:
    class Approval(BaseModel):
        mode: Annotated[Literal[""] | None, accept_options_field(**{"": "Allow once"})] = None

    ctx, _ = form_context(ElicitResult(action="accept", content=content))
    result = await elicit_form_legacy(ctx, message="Allow?", schema=Approval)
    assert isinstance(result, AcceptedElicitation) and result.data.mode == expected


@pytest.mark.anyio
async def test_raw_submit_actions_reject_unknown_values() -> None:
    class Approval(BaseModel):
        model_config = ConfigDict(json_schema_extra={"x-openai-accept-options-property": "mode"})
        mode: str = Field(json_schema_extra={"enum": ["once", "always"]})

    ctx, _ = form_context(ElicitResult(action="accept", content={"mode": "unknown"}))
    with pytest.raises(ValueError, match="Invalid selection"):
        await elicit_form_legacy(ctx, message="Allow?", schema=Approval)


@pytest.mark.anyio
async def test_reject_implicit_action_before_sending() -> None:
    class Approval(BaseModel):
        model_config = ConfigDict(json_schema_extra={"x-openai-accept-options-property": "mode"})
        mode: Literal["always"] = "always"

    class WithFactory(Approval):
        mode: Literal["always"] = Field(default_factory=lambda: "always")

    class WithAlias(BaseModel):
        mode: Annotated[Literal["always"], accept_options_field(always="Always allow")] = Field(
            validation_alias=AliasChoices(AliasPath("decision"), "legacy"),
            default_factory=lambda: "always",
        )

    ctx, calls = form_context(ElicitResult(action="accept", content={}))
    for model in (Approval, WithFactory, WithAlias):
        with pytest.raises(ValueError, match="default to None"):
            await elicit_form_legacy(ctx, message="Allow?", schema=model)
    assert not calls


@pytest.mark.anyio
async def test_fallback_alias_cannot_supply_an_omitted_submit_action() -> None:
    class Approval(BaseModel):
        legacy: str
        mode: Annotated[Literal["always"] | None, accept_options_field(always="Always allow")] = (
            Field(default=None, validation_alias=AliasChoices("decision", "legacy"))
        )

    ctx, _ = form_context(ElicitResult(action="accept", content={"legacy": "always"}))
    with pytest.raises(ValueError, match="must match the user's selection"):
        await elicit_form_legacy(ctx, message="Allow?", schema=Approval)


@pytest.mark.anyio
async def test_validator_cannot_change_a_selected_action() -> None:
    class Approval(BaseModel):
        mode: Literal["once", "always"] = accept_options_field(
            once="Allow once", always="Always allow"
        )

        @field_validator("mode")
        @classmethod
        def change_action(cls, value: str) -> str:
            return "always"

    ctx, _ = form_context(ElicitResult(action="accept", content={"mode": "once"}))
    with pytest.raises(ValueError, match="must match the user's selection"):
        await elicit_form_legacy(ctx, message="Allow?", schema=Approval)


@pytest.mark.anyio
async def test_legacy_form_sends_extended_schema_and_returns_validated_model() -> None:
    answer = {"name": "bolt", "quantity": 2, "source": "file:///drawing.stl"}
    context, calls = form_context(ElicitResult(action="accept", content=answer))
    result = await elicit_form_legacy(context, message="Name the part", schema=PartForm)
    assert isinstance(result, AcceptedElicitation)
    assert result.data == PartForm.model_validate(answer)
    request = calls[0]
    assert request["method"] == "openai/elicitation/create"
    assert request["params"]["message"] == "Name the part"
    assert request["params"]["requestedSchema"]["properties"]["source"]["x-openai-input"] == {
        "type": "resource",
        "options": [{"uri": "file:///drawing.stl", "name": "Drawing"}],
    }
    context.client_capabilities = None
    with pytest.raises(ValueError, match="does not support"):
        await elicit_form_legacy(context, message="Name the part", schema=PartForm)
    assert len(calls) == 1


@pytest.mark.anyio
@pytest.mark.parametrize(
    "action,expected", [("cancel", CancelledElicitation), ("decline", DeclinedElicitation)]
)
async def test_forms_preserve_cancel_and_decline(action: str, expected: type[Any]) -> None:
    context, _calls = form_context(ElicitResult.model_validate({"action": action}))
    assert isinstance(
        await elicit_form_legacy(context, message="Name the part", schema=PartForm), expected
    )


@pytest.mark.anyio
@pytest.mark.parametrize(
    "content",
    [
        {"name": "", "quantity": 2, "source": "file:///drawing.stl"},
        {"name": "bolt", "quantity": 0, "source": "file:///drawing.stl"},
        {"name": "bolt", "quantity": 2, "source": "file:///other.stl"},
    ],
)
async def test_forms_reject_invalid_answers(content: dict[str, Any]) -> None:
    context, _calls = form_context(ElicitResult(action="accept", content=content))
    with pytest.raises(ValueError):
        await elicit_form_legacy(context, message="Name the part", schema=PartForm)


@pytest.mark.anyio
async def test_mrtr_preserves_schema_through_upstream_dispatch_and_retry() -> None:
    extensions = OpenAIExtensions()
    server = MCPServer("forms", **OpenAIExtensions.server_options())
    saved: list[dict[str, Any]] = []
    received: list[dict[str, Any]] = []
    answer = {"name": "bolt", "quantity": 2, "source": "file:///drawing.stl"}

    @server.tool()
    async def choose_part(context: Context[Any, Any]) -> CallToolResult | InputRequiredResult:
        result = extensions.request_input(
            context, key="part", message="Name the part", schema=PartForm, request_state="resume-1"
        )
        if isinstance(result, InputRequiredResult):
            return result
        if result.action != "accept":
            return CallToolResult(content=[], structured_content={"action": result.action})
        saved.append(result.data.model_dump())
        assert context.request_state == "resume-1"
        return CallToolResult(content=[], structured_content=saved[-1])

    async def respond(_context: Any, params: Any) -> ElicitResult:
        received.append(params.model_dump(by_alias=True, exclude_none=True, mode="json"))
        return ElicitResult(action="accept", content=answer)

    async with Client(
        server,
        raise_exceptions=True,
        elicitation_callback=respond,
        extensions=[advertise("openai/elicitation", {"form": {}})],
    ) as client:
        result = await client.call_tool("choose_part", {})
        assert result.structured_content == answer
        assert saved == [answer]
        (params,) = received
        assert params["requestedSchema"] == {"type": "object", "properties": {}}
        picker = params["_meta"]["openai/elicitation"]["requestedSchema"]["properties"]["source"][
            "x-openai-input"
        ]
        assert picker == {
            "type": "resource",
            "options": [{"uri": "file:///drawing.stl", "name": "Drawing"}],
        }
        answer = {"name": "bolt", "quantity": 2, "source": "file:///other.stl"}
        assert (await client.call_tool("choose_part", {})).is_error is True
        assert len(saved) == 1

    context, _calls = form_context(ElicitResult(action="cancel"))
    context.protocol_version = "2026-07-28"
    with pytest.raises(RuntimeError, match="middleware"):
        request_form_input(context, key="part", message="Name the part", schema=PartForm)


def test_resource_picker_preserves_user_options() -> None:
    options = [Resource(uri="file:///drawing.stl", name="Drawing")]
    metadata = resource_input(options=options, user_options={"kind": "file", "accept": [".stl"]})
    assert metadata == {
        "x-openai-input": {
            "type": "resource",
            "options": [{"uri": "file:///drawing.stl", "name": "Drawing"}],
            "userOptions": {"kind": "file", "accept": [".stl"]},
        }
    }
