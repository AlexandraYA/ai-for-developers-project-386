package main

import (
	"fmt"
	"time"

	"github.com/google/uuid"

	"ai-for-developers-project-386/backend/api"
)

const bookingOffset = 3 * 60 * 60

var bookingZone = time.FixedZone("UTC+3", bookingOffset)

const (
	bookingDays     = 14
	gridStartMinute = 9 * 60
	gridEndMinute   = 18 * 60
)

var windowHint = fmt.Sprintf("от сегодня до %d дней вперёд", bookingDays-1)

type booking struct {
	id          uuid.UUID
	eventTypeID uuid.UUID
	name        string
	email       string
	start       time.Time
	end         time.Time
	duration    api.BookingDuration
	createdAt   time.Time
}

func dayStart(t time.Time) time.Time {
	return time.Date(t.Year(), t.Month(), t.Day(), 0, 0, 0, 0, bookingZone)
}

func inBookingWindow(day, now time.Time) bool {
	today := dayStart(now)
	return !day.Before(today) && !day.After(today.AddDate(0, 0, bookingDays-1))
}

func checkSlotTime(start time.Time, slotLength int, now time.Time) string {
	if start.Before(now) {
		return "Нельзя записаться на прошедшее время"
	}
	if !inBookingWindow(dayStart(start), now) {
		return "Дата вне окна записи: " + windowHint
	}
	minute := start.Hour()*60 + start.Minute()
	onGrid := start.Second() == 0 && start.Nanosecond() == 0 &&
		minute >= gridStartMinute && (minute-gridStartMinute)%slotLength == 0 && minute+slotLength <= gridEndMinute
	if !onGrid {
		return "Время не совпадает с сеткой слотов типа события"
	}
	return ""
}

func buildSlots(day time.Time, slotLength int, now time.Time, bookings []booking) ([]api.Slot, int32) {
	var slots []api.Slot
	var free int32
	for start := gridStartMinute; start+slotLength <= gridEndMinute; start += slotLength {
		from := day.Add(time.Duration(start) * time.Minute)
		to := from.Add(time.Duration(slotLength) * time.Minute)
		disabled := from.Before(now) || overlapsAny(from, to, bookings)
		if !disabled {
			free++
		}
		slots = append(slots, api.Slot{StartTime: from, EndTime: to, Disabled: disabled})
	}
	return slots, free
}

func overlapsAny(from, to time.Time, bookings []booking) bool {
	for _, b := range bookings {
		if from.Before(b.end) && b.start.Before(to) {
			return true
		}
	}
	return false
}
