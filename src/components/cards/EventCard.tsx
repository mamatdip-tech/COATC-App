import React from 'react';
import { Calendar, Clock, MapPin, Users, Ticket, Phone, ArrowRight } from 'lucide-react';
import { KirtanEvent } from '../../types';
import { Card, Badge, Button } from '../common/UIComponents';

interface EventCardProps {
  event: KirtanEvent;
  onSelect: (event: KirtanEvent) => void;
}

export const EventCard: React.FC<EventCardProps> = ({ event, onSelect }) => {
  const formatDate = (dateStr: string) => {
    try {
      const d = new Date(dateStr);
      return d.toLocaleDateString('en-IN', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
      });
    } catch {
      return dateStr;
    }
  };

  return (
    <Card
      onClick={() => onSelect(event)}
      className="group overflow-hidden flex flex-col justify-between hover:border-amber-300 transition-all"
      id={`event-card-${event.id}`}
    >
      <div>
        {/* Event Header Banner */}
        <div className="relative h-40 w-full bg-stone-100 overflow-hidden">
          <img
            src={event.imageURL}
            alt={event.title}
            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
            loading="lazy"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-stone-950/70 via-black/20 to-transparent" />

          {/* Date Stamp */}
          <div className="absolute top-3 left-3 bg-white/95 backdrop-blur-xs rounded-xl px-2.5 py-1 text-center shadow-xs">
            <span className="block text-[10px] font-bold text-amber-700 uppercase tracking-wider">
              {new Date(event.eventDate).toLocaleDateString('en-IN', { month: 'short' })}
            </span>
            <span className="block text-base font-extrabold text-stone-900 leading-tight">
              {new Date(event.eventDate).getDate() || '15'}
            </span>
          </div>

          {/* Category & Status */}
          <div className="absolute top-3 right-3 flex items-center gap-1">
            <span className="bg-amber-600 text-white text-[11px] font-bold px-2 py-0.5 rounded-md shadow-2xs">
              {event.category}
            </span>
          </div>

          {/* Venue & Location */}
          <div className="absolute bottom-2.5 left-3 right-3 flex items-center justify-between text-white text-xs">
            <span className="flex items-center gap-1 font-medium truncate drop-shadow-sm">
              <MapPin className="w-3.5 h-3.5 text-amber-300 shrink-0" />
              <strong className="truncate">{event.location}, Odisha</strong>
            </span>
            <span className="bg-emerald-600/90 text-white text-[10px] font-bold px-2 py-0.5 rounded-full shrink-0">
              {event.isFreeEntry ? 'Free Entry' : `Ticket ₹${event.ticketPrice}`}
            </span>
          </div>
        </div>

        {/* Body */}
        <div className="p-4">
          <h3 className="font-display font-bold text-base text-stone-900 leading-snug group-hover:text-amber-700 transition-colors line-clamp-2">
            {event.title}
          </h3>

          <p className="text-xs text-stone-500 line-clamp-2 mt-1 leading-relaxed">
            {event.description}
          </p>

          <div className="mt-3 space-y-1.5 text-xs text-stone-600">
            <div className="flex items-center gap-2">
              <Clock className="w-3.5 h-3.5 text-amber-600 shrink-0" />
              <span>Time: <strong>{event.eventTime}</strong></span>
            </div>

            {event.kirtanTeamName && (
              <div className="flex items-center gap-2">
                <Users className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                <span className="truncate">Performing Team: <strong className="text-stone-900">{event.kirtanTeamName}</strong></span>
              </div>
            )}
          </div>
        </div>
      </div>

      <div className="px-4 pb-4 pt-1">
        <Button
          variant="outline"
          size="sm"
          fullWidth
          className="group-hover:bg-amber-50 group-hover:border-amber-300 group-hover:text-amber-900"
        >
          <span>View Event Details & Venue</span>
          <ArrowRight className="w-4 h-4 ml-1" />
        </Button>
      </div>
    </Card>
  );
};
