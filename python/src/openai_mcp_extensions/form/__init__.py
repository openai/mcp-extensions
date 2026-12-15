"""OpenAI form elicitation with validated MCP responses."""

from openai_mcp_extensions.form._elicitation import (
    OPENAI_ELICITATION_METHOD,
    elicit_form_legacy,
)
from openai_mcp_extensions.form._mrtr import request_form_input
from openai_mcp_extensions.form._resource_picker import (
    UserResourceOptions,
    resource_input,
)
from openai_mcp_extensions.form._schema import accept_options_field

__all__ = [
    "OPENAI_ELICITATION_METHOD",
    "UserResourceOptions",
    "accept_options_field",
    "elicit_form_legacy",
    "request_form_input",
    "resource_input",
]
