import { route } from "~/lib/route";
import { reportRoute } from "./report";

export const whistleblowingRoutes = route().route("/", reportRoute);
