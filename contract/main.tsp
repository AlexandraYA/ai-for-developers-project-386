using TypeSpec.Http;

@service(#{ title: "Календарь звонков" })
@server("http://localhost:8080", "Локальный сервер")
namespace CallCalendar;

model Health {
  status: "ok";
}

@route("/api/health")
@get
op getHealth(): {
  @statusCode statusCode: 200;
  @body body: Health;
};

model EventType {
  @format("uuid")
  id: string;
  title: string;
  duration: 15 | 30 | 45 | 60 | 120;
  description: string;
}

@route("/api/event-types")
@get
op listEventTypes(): {
  @statusCode statusCode: 200;
  @body body: EventType[];
};
