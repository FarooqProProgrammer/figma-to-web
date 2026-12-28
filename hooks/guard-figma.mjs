// PreToolUse: Figwright can edit the Figma file, and this workflow only reads it.
// Anything not on this list asks first, so a tool added by a newer release is not silently allowed.
// The list is the tools @figwright/mcp@0.7.0 marks readOnlyHint; update it with the pin in scripts/figwright-mcp.mjs.
import { readFileSync } from 'node:fs';

const READ_ONLY = new Set(
  `ping get_selection get_document get_node get_nodes_info get_vector get_metadata get_pages search_nodes
  scan_text_nodes scan_nodes_by_types get_styles get_variable_defs get_local_components get_component_api
  get_viewport get_fonts get_annotations get_reactions get_motion_styles get_node_motion get_motion_context
  list_files use_file get_design_context get_screenshot save_screenshots save_image_fills export_pdf
  export_video analyze_project scan_components component_map token_map icon_map design_diff`.split(/\s+/),
);

const tool = JSON.parse(readFileSync(0, 'utf8')).tool_name.split('__').pop();
if (!READ_ONLY.has(tool)) {
  console.log(
    JSON.stringify({
      hookSpecificOutput: {
        hookEventName: 'PreToolUse',
        permissionDecision: 'ask',
        permissionDecisionReason: `figma-to-web only reads the design, and ${tool} is not a read-only Figwright tool. Allow it only if you asked for this change to the Figma file.`,
      },
    }),
  );
}
