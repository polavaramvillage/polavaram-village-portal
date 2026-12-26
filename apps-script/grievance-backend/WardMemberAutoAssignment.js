/**
 * POLAVARAM VILLAGE PORTAL
 * WARD MEMBER AUTO-ASSIGNMENT
 *
 * Automatic assignment is disabled.
 * The President must manually assign every complaint.
 *
 * Kept as a compatibility function for any older
 * code that still calls autoAssignComplaintToWardMember_().
 */

function autoAssignComplaintToWardMember_(complaintId, wardNumber) {
  return {
    success: true,
    assigned: false,
    automaticAssignment: false,
    complaintId: String(complaintId || "").trim(),
    wardNumber: Number(wardNumber) || null,
    status: "Awaiting President Assignment",
    message: "Automatic assignment is disabled. Awaiting President assignment."
  };
}