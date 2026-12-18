import { Snowflake } from "lucide-react";

export function Brand() {
  return (
    <div className="brand">
      <span className="brand-mark"><Snowflake size={22} aria-hidden="true" /></span>
      <span><strong>Crystal Group</strong><small>PERFORMANCE</small></span>
    </div>
  );
}
