import { route } from "../../lib/route";
import { getEventAllergiesRoute } from "./allergy/list";
import { getCalendarFeedRoute } from "./calendar/feed";
import { createRoute } from "./create";
import { deleteRoute } from "./delete";
import { getFavoriteEventsRoute } from "./favorite/get";
import { updateFavoriteRoute as updateFavoriteEventsRoute } from "./favorite/update";
import { createEventFormRoute } from "./form/create";
import { getEventFormRoute } from "./form/get";
import { listEventFormsRoute } from "./form/list";
import { getRoute } from "./get";
import { listRoute } from "./list";
import { listEventMessagesRoute } from "./message/list";
import { sendEventMessageRoute } from "./message/send";
import { testEventMessageRoute } from "./message/test";
import { confirmPaymentRoute } from "./payment/confirm";
import { createPaymentRoute } from "./payment/create";
import { listEventPaymentsRoute } from "./payment/list";
import { refundEventPaymentRoute } from "./payment/refund";
import { paymentWebhookRoute } from "./payment/webhook";
import { createEventReactionRoute } from "./reactions/create";
import { deleteEventReactionRoute } from "./reactions/delete";
import { adminCreateRegistrationRoute } from "./registration/admin-create";
import { setAttendanceRoute } from "./registration/attendance";
import { getMyEventHistoryRoute } from "./registration/history";
import { getMyUpcomingEventsRoute } from "./registration/upcoming";
import { registerToEventRoute } from "./registration/create";
import { deleteEventRegistrationRoute } from "./registration/delete";
import { getAllRegistrationsForEventsRoute } from "./registration/list";
import { createStrikeRoute } from "./strike/create";
import { deleteStrikeRoute } from "./strike/delete";
import { listStrikesByUserRoute } from "./strike/list-by-user";
import { listStrikesRoute } from "./strike/list";
import { updateRoute } from "./update";

export const eventRoutes = route()
    .route("/", listStrikesByUserRoute)
    .route("/", listStrikesRoute)
    .route("/", getMyEventHistoryRoute)
    .route("/", getMyUpcomingEventsRoute)
    .route("/", createStrikeRoute)
    .route("/", deleteStrikeRoute)

    .route("/", getCalendarFeedRoute)

    .route("/favorite", updateFavoriteEventsRoute)
    .route("/favorite", getFavoriteEventsRoute)

    .route("/", createRoute)
    .route("/", listRoute)
    .route("/", updateRoute)
    .route("/", deleteRoute)
    .route("/", getRoute)

    .route("/", registerToEventRoute)
    .route("/", getAllRegistrationsForEventsRoute)
    .route("/", deleteEventRegistrationRoute)
    .route("/", adminCreateRegistrationRoute)
    .route("/", setAttendanceRoute)

    .route("/", getEventAllergiesRoute)

    .route("/", listEventMessagesRoute)
    .route("/", testEventMessageRoute)
    .route("/", sendEventMessageRoute)

    .route("/", createPaymentRoute)
    .route("/", confirmPaymentRoute)
    .route("/", listEventPaymentsRoute)
    .route("/", refundEventPaymentRoute)
    .route("/", paymentWebhookRoute)

    .route("/", createEventFormRoute)
    .route("/", listEventFormsRoute)
    .route("/", getEventFormRoute)

    .route("/", createEventReactionRoute)
    .route("/", deleteEventReactionRoute);
