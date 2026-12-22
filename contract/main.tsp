using TypeSpec.Http;

@service(#{ title: "Календарь звонков" })
@server("http://localhost:8080", "Локальный сервер")
namespace CallCalendar;

model Health {
  status: "ok";
}

model ApiError {
  message: string;
}

model Login {
  login: string;
  password: string;
}

model Token {
  token: string;
}

alias EventDuration = 15 | 30 | 45 | 60 | 120;

model EventTypeInput {
  @minLength(1)
  @maxLength(250)
  title: string;

  duration: EventDuration;

  @maxLength(500)
  description?: string;
}

model EventType {
  @format("uuid")
  id: string;

  ...EventTypeInput;
}

model BookingInput {
  @format("uuid")
  eventTypeId: string;

  startTime: offsetDateTime;

  @minLength(1)
  @maxLength(250)
  name: string;

  email: string;
}

model Booking {
  @format("uuid")
  id: string;

  ...BookingInput;

  duration: EventDuration;

  createdAt: offsetDateTime;
}

model Slot {
  startTime: offsetDateTime;
  endTime: offsetDateTime;
  disabled: boolean;
}

model DaySlots {
  freeCount: int32;
  slots: Slot[];
}

model DayAvailability {
  date: string;
  freeCount: int32;
}

@route("/api/health")
@get
op getHealth(): {
  @statusCode statusCode: 200;
  @body body: Health;
};

@route("/api/auth/login")
@post
op login(@body body: Login): {
  @statusCode statusCode: 200;
  @body body: Token;
} | {
  @statusCode statusCode: 401;
  @body body: ApiError;
};

@route("/api/event-types/{id}/slots")
@get
op listEventTypeSlots(
  @path @format("uuid") id: string,
  @query date: string,
): {
  @statusCode statusCode: 200;
  @body body: DaySlots;
} | {
  @statusCode statusCode: 400;
  @body body: ApiError;
};

@route("/api/event-types/{id}/availability")
@get
op listEventTypeAvailability(@path @format("uuid") id: string): {
  @statusCode statusCode: 200;
  @body body: DayAvailability[];
} | {
  @statusCode statusCode: 400;
  @body body: ApiError;
};

@route("/api/event-types")
@get
op listEventTypes(): {
  @statusCode statusCode: 200;
  @body body: EventType[];
};

@route("/api/event-types")
@post
op createEventType(
  @header authorization?: string,
  @body body: EventTypeInput,
): {
  @statusCode statusCode: 201;
  @body body: EventType;
} | {
  @statusCode statusCode: 400;
  @body body: ApiError;
} | {
  @statusCode statusCode: 401;
  @body body: ApiError;
};

@route("/api/bookings")
@get
op listBookings(@header authorization?: string): {
  @statusCode statusCode: 200;
  @body body: Booking[];
} | {
  @statusCode statusCode: 401;
  @body body: ApiError;
};

@route("/api/bookings")
@post
op createBooking(@body body: BookingInput): {
  @statusCode statusCode: 201;
  @body body: Booking;
} | {
  @statusCode statusCode: 400;
  @body body: ApiError;
} | {
  @statusCode statusCode: 409;
  @body body: ApiError;
} | {
  @statusCode statusCode: 429;
  @body body: ApiError;
};
