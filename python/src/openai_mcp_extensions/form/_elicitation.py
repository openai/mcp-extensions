"""OpenAI form elicitation with validated MCP responses."""

from __future__ import annotations

from typing import Any, Literal, cast

from mcp.server.elicitation import (
    AcceptedElicitation,
    CancelledElicitation,
    DeclinedElicitation,
    ElicitationResult,
    ElicitSchemaModelT,
)
from mcp.server.mcpserver.context import Context
from mcp.shared.message import ServerMessageMetadata
from mcp_types import (
    ClientCapabilities,
    ElicitRequestFormParams,
    ElicitResult,
    Request,
    ServerRequest,
)
from mcp_types.version import MODERN_PROTOCOL_VERSIONS
from pydantic import ValidationError

from openai_mcp_extensions.form._schema import action_field_name, render_form_schema
from openai_mcp_form_protocol import FormField, FormSchema, validate_form_selections

OPENAI_ELICITATION_EXTENSION_ID = "openai/elicitation"
OPENAI_ELICITATION_METHOD = "openai/elicitation/create"


def supports_openai_form(capabilities: ClientCapabilities | None) -> bool:
    if capabilities is None or not capabilities.extensions:
        return False
    settings = capabilities.extensions.get(OPENAI_ELICITATION_EXTENSION_ID)
    return isinstance(settings, dict) and isinstance(settings.get("form"), dict)


class _OpenAIFormRequest(Request[ElicitRequestFormParams, Literal["openai/elicitation/create"]]):
    method: Literal["openai/elicitation/create"] = OPENAI_ELICITATION_METHOD


async def elicit_form_legacy(
    context: Context[Any, Any],
    *,
    mode: Literal["form"] = "form",
    message: str,
    schema: type[ElicitSchemaModelT],
) -> ElicitationResult[ElicitSchemaModelT]:
    """Request a form on connections that predate MCP 2026-07-28."""

    if mode != "form":
        raise ValueError("Unsupported OpenAI elicitation mode")
    if context.protocol_version in MODERN_PROTOCOL_VERSIONS:
        raise ValueError("Use request_form_input for MCP 2026-07-28 or newer")
    if not supports_openai_form(context.client_capabilities):
        raise ValueError(
            f"The MCP client does not support {OPENAI_ELICITATION_EXTENSION_ID} form requests"
        )

    requested_schema, validated_form = render_form_schema(schema)
    request = _OpenAIFormRequest(
        params=ElicitRequestFormParams(
            message=message,
            requested_schema=requested_schema,
        ),
    )
    result = await context.session.send_request(
        cast(ServerRequest, request),
        ElicitResult,
        metadata=ServerMessageMetadata(
            related_request_id=context.request_context.request_id,
        ),
    )

    return validate_form_result(result, schema, validated_form)


def validate_form_result(
    result: ElicitResult,
    schema: type[ElicitSchemaModelT],
    form: FormSchema[FormField],
) -> ElicitationResult[ElicitSchemaModelT]:
    if result.action == "accept":
        if result.content is None:
            raise ValueError("Received an accepted elicitation with no content")
        validate_form_selections(form, result.content)
        action = form.accept_options_property
        submitted = result.content.get(action) if action is not None else None
        try:
            validated_data = schema.model_validate(result.content, by_alias=True)
        except ValidationError as error:
            raise ValueError(
                "Received an accepted elicitation whose content does not match the requested schema"
            ) from error
        if action is not None:
            field = action_field_name(schema, action)
            if getattr(validated_data, field) != submitted:
                raise ValueError("Submit action must match the user's selection")
        return AcceptedElicitation(data=validated_data)
    if result.action == "decline":
        return DeclinedElicitation()
    return CancelledElicitation()
