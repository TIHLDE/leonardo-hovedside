import { route } from "~/lib/route";
import { addMemberRoute } from "./add";
import { listFormerMembersRoute } from "./history";
import { listMembersRoute } from "./list";
import { removeMemberRoute } from "./remove";
import {
    approveJoinRequestRoute,
    declineJoinRequestRoute,
    listJoinRequestsRoute,
} from "./join-requests";
import {
    leaveGroupRoute,
    requestToJoinRoute,
    withdrawJoinRequestRoute,
} from "./self";
import { updateMemberRoleRoute } from "./update";

export const membersRoutes = route()
    .route("/", listFormerMembersRoute)
    .route("/", listMembersRoute)
    .route("/", addMemberRoute)
    .route("/", updateMemberRoleRoute)
    .route("/", removeMemberRoute)
    .route("/", requestToJoinRoute)
    .route("/", withdrawJoinRequestRoute)
    .route("/", leaveGroupRoute)
    .route("/", listJoinRequestsRoute)
    .route("/", approveJoinRequestRoute)
    .route("/", declineJoinRequestRoute);
