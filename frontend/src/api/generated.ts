export interface ApiError {
  message: string;
}

export type BookingDuration = typeof BookingDuration[keyof typeof BookingDuration];


export const BookingDuration = {
  NUMBER_15: 15,
  NUMBER_30: 30,
  NUMBER_45: 45,
  NUMBER_60: 60,
  NUMBER_120: 120,
} as const;

export interface Booking {
  id: string;
  eventTypeId: string;
  startTime: string;
  /**
     * @minLength 1
     * @maxLength 250
     */
  name: string;
  email: string;
  duration: BookingDuration;
  createdAt: string;
}

export interface BookingInput {
  eventTypeId: string;
  startTime: string;
  /**
     * @minLength 1
     * @maxLength 250
     */
  name: string;
  email: string;
}

export interface DayAvailability {
  date: string;
  freeCount: number;
}

export interface Slot {
  startTime: string;
  endTime: string;
  disabled: boolean;
}

export interface DaySlots {
  freeCount: number;
  slots: Slot[];
}

export type EventTypeDuration = typeof EventTypeDuration[keyof typeof EventTypeDuration];


export const EventTypeDuration = {
  NUMBER_15: 15,
  NUMBER_30: 30,
  NUMBER_45: 45,
  NUMBER_60: 60,
  NUMBER_120: 120,
} as const;

export interface EventType {
  id: string;
  /**
     * @minLength 1
     * @maxLength 250
     */
  title: string;
  duration: EventTypeDuration;
  /** @maxLength 500 */
  description?: string;
}

export type EventTypeInputDuration = typeof EventTypeInputDuration[keyof typeof EventTypeInputDuration];


export const EventTypeInputDuration = {
  NUMBER_15: 15,
  NUMBER_30: 30,
  NUMBER_45: 45,
  NUMBER_60: 60,
  NUMBER_120: 120,
} as const;

export interface EventTypeInput {
  /**
     * @minLength 1
     * @maxLength 250
     */
  title: string;
  duration: EventTypeInputDuration;
  /** @maxLength 500 */
  description?: string;
}

export type HealthStatus = typeof HealthStatus[keyof typeof HealthStatus];


export const HealthStatus = {
  ok: 'ok',
} as const;

export interface Health {
  status: HealthStatus;
}

export interface Login {
  login: string;
  password: string;
}

export interface Token {
  token: string;
}

export type ListEventTypeSlotsParams = {
  date: string;
};

const getHeaders = (...sources: (RequestInit['headers'] | Record<string, string | number | boolean | bigint | readonly string[] | undefined>)[]) => {
  const seen = new Set<string>();
  const layers: [string, string | readonly string[]][][] = [];
  for (const source of sources.reverse()) {
    if (!source) continue;
    const entries = source instanceof Headers
      ? source.entries()
      : Symbol.iterator in source
        ? Array.from(source as Iterable<Iterable<string>>, (entry) => Array.from(entry) as [string, string])
        : Object.entries<string | number | boolean | bigint | readonly string[] | undefined>(source);
    const layer: [string, string | readonly string[]][] = [];
    for (const [name, value] of entries) {
      if (value !== undefined && !seen.has(name.toLowerCase())) layer.push([name, typeof value === 'object' ? value : String(value)]);
    }
    for (const [name] of layer) seen.add(name.toLowerCase());
    layers.push(layer);
  }
  return Object.fromEntries(layers.reverse().flat()) as Extract<RequestInit['headers'], Record<string, unknown>>;
};

const jsonRequestOptions = <Method extends string>(method: Method, body: unknown, headers: globalThis.Parameters<typeof getHeaders>[number]) => ({
  method,
  headers: getHeaders({ 'Content-Type': 'application/json' }, headers),
  body: JSON.stringify(body),
});

export type loginResponse200 = {
  data: Token
  status: 200
}

export type loginResponse401 = {
  data: ApiError
  status: 401
}

export type loginResponseSuccess = (loginResponse200) & {
  headers: Headers;
};
export type loginResponseError = (loginResponse401) & {
  headers: Headers;
};

export type loginResponse = (loginResponseSuccess | loginResponseError)

export const getLoginUrl = () => {




  return `/api/auth/login`
}

export const login = async (loginBody: Login, options?: RequestInit): Promise<loginResponse> => {

  const res = await fetch(getLoginUrl(),
  {
    ...options,
    ...jsonRequestOptions('POST', loginBody, options?.headers)
  }
)


  const body = [204, 205, 304].includes(res.status) ? null : await res.text();

  const data: loginResponse['data'] = body ? JSON.parse(body) : {}
  return { data, status: res.status, headers: res.headers } as loginResponse
}



export type listBookingsResponse200 = {
  data: Booking[]
  status: 200
}

export type listBookingsResponse401 = {
  data: ApiError
  status: 401
}

export type listBookingsResponseSuccess = (listBookingsResponse200) & {
  headers: Headers;
};
export type listBookingsResponseError = (listBookingsResponse401) & {
  headers: Headers;
};

export type listBookingsResponse = (listBookingsResponseSuccess | listBookingsResponseError)

export const getListBookingsUrl = () => {




  return `/api/bookings`
}

export const listBookings = async ( options?: RequestInit): Promise<listBookingsResponse> => {

  const res = await fetch(getListBookingsUrl(),
  {
    ...options,
    method: 'GET'


  }
)


  const body = [204, 205, 304].includes(res.status) ? null : await res.text();

  const data: listBookingsResponse['data'] = body ? JSON.parse(body) : {}
  return { data, status: res.status, headers: res.headers } as listBookingsResponse
}



export type createBookingResponse201 = {
  data: Booking
  status: 201
}

export type createBookingResponse400 = {
  data: ApiError
  status: 400
}

export type createBookingResponse409 = {
  data: ApiError
  status: 409
}

export type createBookingResponse429 = {
  data: ApiError
  status: 429
}

export type createBookingResponseSuccess = (createBookingResponse201) & {
  headers: Headers;
};
export type createBookingResponseError = (createBookingResponse400 | createBookingResponse409 | createBookingResponse429) & {
  headers: Headers;
};

export type createBookingResponse = (createBookingResponseSuccess | createBookingResponseError)

export const getCreateBookingUrl = () => {




  return `/api/bookings`
}

export const createBooking = async (bookingInput: BookingInput, options?: RequestInit): Promise<createBookingResponse> => {

  const res = await fetch(getCreateBookingUrl(),
  {
    ...options,
    ...jsonRequestOptions('POST', bookingInput, options?.headers)
  }
)


  const body = [204, 205, 304].includes(res.status) ? null : await res.text();

  const data: createBookingResponse['data'] = body ? JSON.parse(body) : {}
  return { data, status: res.status, headers: res.headers } as createBookingResponse
}



export type listEventTypesResponse200 = {
  data: EventType[]
  status: 200
}

export type listEventTypesResponseSuccess = (listEventTypesResponse200) & {
  headers: Headers;
};
;

export type listEventTypesResponse = (listEventTypesResponseSuccess)

export const getListEventTypesUrl = () => {




  return `/api/event-types`
}

export const listEventTypes = async ( options?: RequestInit): Promise<listEventTypesResponse> => {

  const res = await fetch(getListEventTypesUrl(),
  {
    ...options,
    method: 'GET'


  }
)


  const body = [204, 205, 304].includes(res.status) ? null : await res.text();

  const data: listEventTypesResponse['data'] = body ? JSON.parse(body) : {}
  return { data, status: res.status, headers: res.headers } as listEventTypesResponse
}



export type createEventTypeResponse201 = {
  data: EventType
  status: 201
}

export type createEventTypeResponse400 = {
  data: ApiError
  status: 400
}

export type createEventTypeResponse401 = {
  data: ApiError
  status: 401
}

export type createEventTypeResponseSuccess = (createEventTypeResponse201) & {
  headers: Headers;
};
export type createEventTypeResponseError = (createEventTypeResponse400 | createEventTypeResponse401) & {
  headers: Headers;
};

export type createEventTypeResponse = (createEventTypeResponseSuccess | createEventTypeResponseError)

export const getCreateEventTypeUrl = () => {




  return `/api/event-types`
}

export const createEventType = async (eventTypeInput: EventTypeInput, options?: RequestInit): Promise<createEventTypeResponse> => {

  const res = await fetch(getCreateEventTypeUrl(),
  {
    ...options,
    ...jsonRequestOptions('POST', eventTypeInput, options?.headers)
  }
)


  const body = [204, 205, 304].includes(res.status) ? null : await res.text();

  const data: createEventTypeResponse['data'] = body ? JSON.parse(body) : {}
  return { data, status: res.status, headers: res.headers } as createEventTypeResponse
}



export type listEventTypeAvailabilityResponse200 = {
  data: DayAvailability[]
  status: 200
}

export type listEventTypeAvailabilityResponse400 = {
  data: ApiError
  status: 400
}

export type listEventTypeAvailabilityResponseSuccess = (listEventTypeAvailabilityResponse200) & {
  headers: Headers;
};
export type listEventTypeAvailabilityResponseError = (listEventTypeAvailabilityResponse400) & {
  headers: Headers;
};

export type listEventTypeAvailabilityResponse = (listEventTypeAvailabilityResponseSuccess | listEventTypeAvailabilityResponseError)

export const getListEventTypeAvailabilityUrl = (id: string,) => {




  return `/api/event-types/${id}/availability`
}

export const listEventTypeAvailability = async (id: string, options?: RequestInit): Promise<listEventTypeAvailabilityResponse> => {

  const res = await fetch(getListEventTypeAvailabilityUrl(id),
  {
    ...options,
    method: 'GET'


  }
)


  const body = [204, 205, 304].includes(res.status) ? null : await res.text();

  const data: listEventTypeAvailabilityResponse['data'] = body ? JSON.parse(body) : {}
  return { data, status: res.status, headers: res.headers } as listEventTypeAvailabilityResponse
}



export type listEventTypeSlotsResponse200 = {
  data: DaySlots
  status: 200
}

export type listEventTypeSlotsResponse400 = {
  data: ApiError
  status: 400
}

export type listEventTypeSlotsResponseSuccess = (listEventTypeSlotsResponse200) & {
  headers: Headers;
};
export type listEventTypeSlotsResponseError = (listEventTypeSlotsResponse400) & {
  headers: Headers;
};

export type listEventTypeSlotsResponse = (listEventTypeSlotsResponseSuccess | listEventTypeSlotsResponseError)

export const getListEventTypeSlotsUrl = (id: string,
    params: ListEventTypeSlotsParams,) => {
  const normalizedParams = new URLSearchParams();

  Object.entries(params || {}).forEach(([key, value]) => {

    if (value !== undefined) {
      normalizedParams.append(key, value === null ? 'null' : String(value))
    }
  });

  const stringifiedParams = normalizedParams.toString();

  return stringifiedParams.length > 0 ? `/api/event-types/${id}/slots?${stringifiedParams}` : `/api/event-types/${id}/slots`
}

export const listEventTypeSlots = async (id: string,
    params: ListEventTypeSlotsParams, options?: RequestInit): Promise<listEventTypeSlotsResponse> => {

  const res = await fetch(getListEventTypeSlotsUrl(id,params),
  {
    ...options,
    method: 'GET'


  }
)


  const body = [204, 205, 304].includes(res.status) ? null : await res.text();

  const data: listEventTypeSlotsResponse['data'] = body ? JSON.parse(body) : {}
  return { data, status: res.status, headers: res.headers } as listEventTypeSlotsResponse
}



export type getHealthResponse200 = {
  data: Health
  status: 200
}

export type getHealthResponseSuccess = (getHealthResponse200) & {
  headers: Headers;
};
;

export type getHealthResponse = (getHealthResponseSuccess)

export const getGetHealthUrl = () => {




  return `/api/health`
}

export const getHealth = async ( options?: RequestInit): Promise<getHealthResponse> => {

  const res = await fetch(getGetHealthUrl(),
  {
    ...options,
    method: 'GET'


  }
)


  const body = [204, 205, 304].includes(res.status) ? null : await res.text();

  const data: getHealthResponse['data'] = body ? JSON.parse(body) : {}
  return { data, status: res.status, headers: res.headers } as getHealthResponse
}
