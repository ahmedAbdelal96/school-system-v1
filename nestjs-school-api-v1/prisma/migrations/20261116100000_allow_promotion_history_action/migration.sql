-- Promotion is a first-class academic placement history event.
-- Keep the original applied migration immutable and widen only the forward constraint.
ALTER TABLE "studentPlacementHistory"
  DROP CONSTRAINT IF EXISTS "studentPlacementHistory_action_check";

ALTER TABLE "studentPlacementHistory"
  ADD CONSTRAINT "studentPlacementHistory_action_check"
  CHECK ("action" IN ('assign', 'move', 'remove', 'promote'));
