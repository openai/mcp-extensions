"""Schema generation and validation for OpenAI forms."""

from __future__ import annotations

from typing import Any

from pydantic import AliasChoices, BaseModel, Field
from pydantic.json_schema import GenerateJsonSchema, JsonSchemaValue
from pydantic_core import core_schema

from openai_mcp_form_protocol import FormField, FormSchema

_ACCEPT_PROPERTY = "x-openai-accept-options-property"
_ACTION_LABELS = "x-openai-action-labels"


def accept_options_field(**labels: str) -> Any:
    """Label a string Literal field's choices as submit buttons on an OpenAI form."""
    if not labels or any(not label.strip() for label in labels.values()):
        raise ValueError("Provide a nonempty label for each submit action")
    extra: JsonSchemaValue = {_ACTION_LABELS: labels}
    return Field(json_schema_extra=extra)


class _FormJsonSchema(GenerateJsonSchema):
    def model_field_schema(self, schema: core_schema.ModelField) -> JsonSchemaValue:
        alias = schema.get("validation_alias")
        if isinstance(alias, list) and not any(
            isinstance(path, list) and len(path) == 1 and isinstance(path[0], str) for path in alias
        ):
            raise ValueError("Form fields must use flat validation aliases")
        return super().model_field_schema(schema)

    def nullable_schema(self, schema: core_schema.NullableSchema) -> JsonSchemaValue:
        # Optional form fields are omitted rather than submitted as null.
        return self.generate_inner(schema["schema"])

    def model_fields_schema(self, schema: core_schema.ModelFieldsSchema) -> JsonSchemaValue:
        result = super().model_fields_schema(schema)
        for field in result["properties"].values():
            if field.get("default") is None:
                field.pop("default", None)
        return result

    def literal_schema(self, schema: core_schema.LiteralSchema) -> JsonSchemaValue:
        result = super().literal_schema(schema)
        if result.get("type") == "string" and "const" in result:
            result["enum"] = [result.pop("const")]
        return result


def render_form_schema(
    model: type[BaseModel],
) -> tuple[JsonSchemaValue, FormSchema[FormField]]:
    form = model.model_json_schema(by_alias=True, schema_generator=_FormJsonSchema)
    for name, prop in form.get("properties", {}).items():
        labels = prop.pop(_ACTION_LABELS, None)
        if labels is None:
            continue
        if form.setdefault(_ACCEPT_PROPERTY, name) != name:
            raise ValueError("Only one field can define submit actions")
        choices = prop.pop("enum", [])
        if set(choices) != labels.keys():
            raise ValueError(f"Submit labels must match the string Literal values of {name!r}")
        prop["oneOf"] = [{"const": value, "title": labels[value]} for value in choices]

    validated = FormSchema[FormField].model_validate(form)
    action = validated.accept_options_property
    if action is not None:
        field = model.model_fields[action_field_name(model, action)]
        if not field.is_required() and field.default is not None:
            raise ValueError("Optional submit actions must default to None")
    return form, validated


def action_field_name(model: type[BaseModel], action: str) -> str:
    """Resolve the first flat validation alias, as in Pydantic's generated schema."""
    matches: list[str] = []
    for name, field in model.model_fields.items():
        alias = field.validation_alias
        if isinstance(alias, AliasChoices):
            alias = next((path[0] for path in alias.convert_to_aliases() if len(path) == 1), None)
        if action == (alias if isinstance(alias, str) else name):
            matches.append(name)
    if len(matches) != 1:
        raise ValueError(f"Submit action {action!r} must identify exactly one field")
    return matches[0]
