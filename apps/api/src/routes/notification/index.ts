import { route } from "../../lib/route";
import { deleteNotificationRoute } from "./delete";
import { registerDeviceRoute, unregisterDeviceRoute } from "./device";
import { listNotificationsRoute } from "./list";
import { markAllReadNotificationsRoute } from "./mark-all-read";
import { markReadNotificationRoute } from "./mark-read";

export const notificationRoutes = route()
    .route("/", registerDeviceRoute)
    .route("/", unregisterDeviceRoute)
    .route("/", listNotificationsRoute)
    .route("/", deleteNotificationRoute)
    .route("/", markAllReadNotificationsRoute)
    .route("/", markReadNotificationRoute);
