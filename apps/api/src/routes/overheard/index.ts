import { route } from "~/lib/route";
import { deleteRoute } from "./delete";
import { listRoute } from "./list";
import { reviewRoute } from "./review";
import { reviewListRoute } from "./review-list";
import { submitRoute } from "./submit";

export const overheardRoutes = route()
    .route("/", reviewListRoute)
    .route("/", listRoute)
    .route("/", submitRoute)
    .route("/", reviewRoute)
    .route("/", deleteRoute);
