import { route } from "~/lib/route";
import {
    createExpenseRoute,
    createHsCaseRoute,
    createSportsSupportRoute,
    createSupportRoute,
} from "./create";
import { getAttachmentRoute, getPdfRoute, regeneratePdfRoute } from "./files";
import { getRoute } from "./get";
import { listMineRoute, listRoute } from "./list";
import { optionsRoute } from "./options";
import { updateStatusRoute } from "./update-status";

export const applicationRoutes = route()
    .route("/", optionsRoute)
    .route("/", listMineRoute)
    .route("/", createExpenseRoute)
    .route("/", createSupportRoute)
    .route("/", createSportsSupportRoute)
    .route("/", createHsCaseRoute)
    .route("/", listRoute)
    .route("/", getPdfRoute)
    .route("/", getAttachmentRoute)
    .route("/", regeneratePdfRoute)
    .route("/", updateStatusRoute)
    .route("/", getRoute);
