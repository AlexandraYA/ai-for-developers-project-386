import "../frontend/node_modules/@typespec/http";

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
