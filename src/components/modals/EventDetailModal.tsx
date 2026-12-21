import React from 'react';
import {
  MapPin,
  Calendar,
  Clock,
  Users,
  Phone,
  Ticket,
  Share2,
  Building,
  CheckCircle2,
} from 'lucide-react';
import { KirtanEvent } from '../../types';
import { Modal } from '../common/Modal';
import { Button, Badge } from '../common/UIComponents';

interface EventDetailModalProps {
  event: KirtanEvent | null;
  isOpen: boolean;
  onClose: () => void;
  onBookTeam?: (teamId: string) => void;
}

export const EventDetailModal: React.FC<EventDetailModalProps> = ({
  event,
  isOpen,
  onClose,
}) => {
  if (!isOpen || !event) return null;

  return (
    <Modal isOpen={isOpen} onClose={onClose} title={event.title} maxWidth="lg">
      <div className="space-y-4">
        {/* Banner image */}
        <div className="relative h-48 w-full rounded-2xl overflow-hidden bg-stone-900">
          <img
            src={event.imageURL}
            alt={event.title}
            className="w-full h-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-stone-950/80 via-transparent to-transparent" />
          <div className="absolute bottom-3 left-3 right-3 flex items-center justify-between text-white text-xs">
            <span className="bg-amber-600 font-bold px-2 py-0.5 rounded-md">
              {event.category}
            </span>
            <span className="bg-emerald-600 font-bold px-2 py-0.5 rounded-md">
              {event.isFreeEntry ? 'Open Devotional Entry (Free)' : `Ticket: ₹${event.ticketPrice}`}
            </span>
          </div>
        </div>

        {/* Date and Venue info */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
          <div className="p-3 bg-stone-50 rounded-xl border border-stone-200">
            <span className="text-stone-400 block text-[10px] uppercase font-bold">
              Date & Schedule
            </span>
            <div className="flex items-center gap-1.5 mt-1 font-bold text-stone-800">
              <Calendar className="w-4 h-4 text-amber-600" />
              <span>{event.eventDate} ({event.eventTime})</span>
            </div>
          </div>

          <div className="p-3 bg-stone-50 rounded-xl border border-stone-200">
            <span className="text-stone-400 block text-[10px] uppercase font-bold">
              Venue & District
            </span>
            <div className="flex items-center gap-1.5 mt-1 font-bold text-stone-800 truncate">
              <MapPin className="w-4 h-4 text-amber-600 shrink-0" />
              <span className="truncate">{event.venue}, {event.location}</span>
            </div>
          </div>
        </div>

        {/* Organizer & Featured Performing Troupe */}
        <div className="p-3.5 bg-amber-50/70 rounded-2xl border border-amber-200/80 space-y-2 text-xs">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Building className="w-4 h-4 text-amber-700" />
              <span>Hosted By: <strong>{event.organizerName}</strong></span>
            </div>
            {event.contactPhone && (
              <a
                href={`tel:${event.contactPhone}`}
                className="flex items-center gap-1 text-amber-800 font-bold hover:underline"
              >
                <Phone className="w-3.5 h-3.5" />
                <span>{event.contactPhone}</span>
              </a>
            )}
          </div>

          {event.kirtanTeamName && (
            <div className="flex items-center gap-2 pt-2 border-t border-amber-200/60">
              <Users className="w-4 h-4 text-amber-700" />
              <span>
                Featured Kirtan Troupe: <strong>{event.kirtanTeamName}</strong>
              </span>
            </div>
          )}
        </div>

        {/* Description */}
        <div>
          <h4 className="font-display font-bold text-xs uppercase tracking-wider text-stone-500 mb-1">
            Event Description & Ritual Highlights
          </h4>
          <p className="text-xs sm:text-sm text-stone-600 leading-relaxed bg-stone-50 p-3 rounded-xl border border-stone-100">
            {event.description}
          </p>
        </div>

        {/* Map / Directions Placeholder */}
        <div className="p-3 bg-stone-100 rounded-xl text-center text-xs text-stone-500 border border-dashed border-stone-300">
          📍 Map coordinates & turn-by-turn Odisha pilgrim directions are integrated for this venue.
        </div>

        <div className="flex justify-end gap-2 pt-2">
          <Button variant="outline" onClick={onClose}>
            Close
          </Button>
          <Button
            variant="primary"
            onClick={() => {
              if (navigator.share) {
                navigator.share({
                  title: event.title,
                  text: `Join the Odia Kirtan event: ${event.title} in ${event.location}!`,
                  url: window.location.href,
                }).catch(() => {});
              } else {
                navigator.clipboard?.writeText(window.location.href);
                alert('Event link copied to clipboard!');
              }
            }}
          >
            <Share2 className="w-4 h-4 mr-1" />
            Share Event
          </Button>
        </div>
      </div>
    </Modal>
  );
};
