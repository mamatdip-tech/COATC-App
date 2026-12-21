import React, { useState } from 'react';
import { Calendar, Clock, MapPin, IndianRupee, Users, Send, CheckCircle2 } from 'lucide-react';
import { ArtistProfile, TeamProfile } from '../../types';
import { Modal } from '../common/Modal';
import { Button } from '../common/UIComponents';
import { useAuth } from '../../context/AuthContext';
import { useApp } from '../../context/AppContext';
import { ODISHA_DISTRICTS, getTownsForDistrict } from '../../config/districts';

interface BookingModalProps {
  target: ArtistProfile | TeamProfile | null;
  targetType: 'artist' | 'team';
  isOpen: boolean;
  onClose: () => void;
}

export const BookingModal: React.FC<BookingModalProps> = ({
  target,
  targetType,
  isOpen,
  onClose,
}) => {
  const { userProfile } = useAuth();
  const { submitBooking } = useApp();

  const [requesterName, setRequesterName] = useState(userProfile?.displayName || '');
  const [requesterEmail, setRequesterEmail] = useState(userProfile?.email || '');
  const [requesterPhone, setRequesterPhone] = useState(userProfile?.phoneNumber || '');
  const [eventType, setEventType] = useState('Jagannath Rath Yatra / Mela');
  const [eventDate, setEventDate] = useState('');
  const [eventTime, setEventTime] = useState('06:00 PM');
  const [eventDistrict, setEventDistrict] = useState(userProfile?.districtName || 'Khordha');
  const [eventTown, setEventTown] = useState(userProfile?.town || 'Bhubaneswar');
  const [eventLocation, setEventLocation] = useState('');
  const [expectedAudienceSize, setExpectedAudienceSize] = useState('500 - 1,000 attendees');
  const [budget, setBudget] = useState(
    target ? `₹${target.startingPrice.toLocaleString('en-IN')}` : '₹10,000'
  );
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);

  if (!target) return null;

  const handleDistrictChange = (districtName: string) => {
    setEventDistrict(districtName);
    const districtObj = ODISHA_DISTRICTS.find((d) => d.name === districtName);
    if (districtObj) {
      const availableTowns = getTownsForDistrict(districtObj.id);
      setEventTown(availableTowns[0] || 'Main Town');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!requesterName || !requesterPhone || !eventDate) {
      alert('Please fill in your name, contact phone number, and event date.');
      return;
    }

    setSubmitting(true);
    try {
      await submitBooking({
        requesterId: userProfile?.id || `guest-${Date.now()}`,
        requesterName,
        requesterEmail: requesterEmail || 'guest@coatc.org',
        requesterPhone,
        targetType,
        targetId: target.id,
        targetName: target.name,
        eventType,
        eventDate,
        eventTime,
        eventDistrict,
        eventTown,
        eventLocation: eventLocation || `${eventTown}, ${eventDistrict}`,
        expectedAudienceSize,
        budget,
        message,
      });

      setIsSuccess(true);
    } catch (err) {
      alert('Could not submit booking enquiry. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleModalClose = () => {
    setIsSuccess(false);
    onClose();
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={handleModalClose}
      title={isSuccess ? 'Enquiry Submitted' : `Book / Enquire: ${target.name}`}
      maxWidth="lg"
    >
      {isSuccess ? (
        <div className="py-8 text-center space-y-4">
          <div className="w-14 h-14 bg-emerald-100 text-emerald-600 rounded-full flex items-center justify-center mx-auto shadow-inner">
            <CheckCircle2 className="w-8 h-8" />
          </div>
          <div>
            <h3 className="text-lg font-extrabold text-stone-900">
              Your Booking Enquiry Has Been Sent!
            </h3>
            <p className="text-xs sm:text-sm text-stone-500 mt-1 max-w-md mx-auto">
              {target.name} has been notified. You can track status in your Dashboard under "My
              Booking Requests".
            </p>
          </div>
          <div className="p-3 bg-stone-50 rounded-xl border border-stone-200 text-xs text-stone-700 max-w-sm mx-auto text-left space-y-1">
            <div className="flex justify-between">
              <span className="text-stone-400">Recipient:</span>
              <span className="font-semibold text-stone-900">{target.name}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-stone-400">Date:</span>
              <span className="font-semibold text-stone-900">{eventDate}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-stone-400">Location:</span>
              <span className="font-semibold text-stone-900">
                {eventTown}, {eventDistrict}
              </span>
            </div>
          </div>
          <Button variant="primary" onClick={handleModalClose} className="px-6 shadow-md font-bold">
            Done
          </Button>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-3.5">
          {/* Summary Banner */}
          <div className="p-3 bg-amber-50/80 rounded-2xl border border-amber-200/80 flex items-center gap-3">
            <img
              src={target.photoURL}
              alt={target.name}
              className="w-12 h-12 rounded-xl object-cover border border-amber-300"
            />
            <div className="flex-1 min-w-0">
              <h4 className="font-bold text-xs sm:text-sm text-amber-950 truncate">{target.name}</h4>
              <p className="text-xs text-amber-800">
                Starting Fee: ₹{target.startingPrice.toLocaleString('en-IN')} •{' '}
                {targetType === 'artist' ? 'Individual Artist' : 'Performing Troupe'}
              </p>
            </div>
          </div>

          {/* Organizer / Contact Info */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1">Your Full Name</label>
              <input
                type="text"
                required
                value={requesterName}
                onChange={(e) => setRequesterName(e.target.value)}
                placeholder="e.g. Ramesh Senapati / Event Samiti"
                className="w-full text-xs p-2.5 border border-stone-200 rounded-xl outline-none focus:ring-2 focus:ring-amber-500/20"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1">
                Contact Phone / WhatsApp
              </label>
              <input
                type="tel"
                required
                value={requesterPhone}
                onChange={(e) => setRequesterPhone(e.target.value)}
                placeholder="+91 94370 12345"
                className="w-full text-xs p-2.5 border border-stone-200 rounded-xl outline-none focus:ring-2 focus:ring-amber-500/20"
              />
            </div>
          </div>

          {/* Event Occasion & Date */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1">Event Occasion</label>
              <select
                value={eventType}
                onChange={(e) => setEventType(e.target.value)}
                className="w-full text-xs p-2.5 border border-stone-200 rounded-xl bg-white outline-none"
              >
                <option value="Jagannath Rath Yatra / Mela">Jagannath Rath Yatra / Mela</option>
                <option value="Bhajan Sandhya">Bhajan Sandhya</option>
                <option value="Danda Jatra / Chaitra Parba">Danda Jatra / Chaitra Parba</option>
                <option value="Krushnaguru Sabha / Geeta Byakhya">Krushnaguru Sabha</option>
                <option value="Marriage / Auspicious Function">Marriage / Reception</option>
                <option value="Temple Festival / Yajna">Temple Festival / Yajna</option>
                <option value="Cultural Stage Program">Cultural Stage Program</option>
                <option value="Akhanda Harinama">Akhanda Harinama</option>
                <option value="Other">Other Occasion</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1">Event Date</label>
              <input
                type="date"
                required
                value={eventDate}
                onChange={(e) => setEventDate(e.target.value)}
                className="w-full text-xs p-2.5 border border-stone-200 rounded-xl outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1">Event Time</label>
              <input
                type="text"
                value={eventTime}
                onChange={(e) => setEventTime(e.target.value)}
                placeholder="e.g. 06:30 PM"
                className="w-full text-xs p-2.5 border border-stone-200 rounded-xl outline-none"
              />
            </div>
          </div>

          {/* District & Town Selector */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1">
                Event District (Odisha)
              </label>
              <select
                value={eventDistrict}
                onChange={(e) => handleDistrictChange(e.target.value)}
                className="w-full text-xs p-2.5 border border-stone-200 rounded-xl bg-white outline-none"
              >
                {ODISHA_DISTRICTS.map((d) => (
                  <option key={d.id} value={d.name}>
                    {d.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1">Event Town / City</label>
              <input
                type="text"
                value={eventTown}
                onChange={(e) => setEventTown(e.target.value)}
                placeholder="e.g. Bhubaneswar, Puri, Berhampur"
                className="w-full text-xs p-2.5 border border-stone-200 rounded-xl outline-none"
              />
            </div>
          </div>

          {/* Venue & Budget */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-stone-700 mb-1">
                Specific Venue / Temple / Address
              </label>
              <input
                type="text"
                value={eventLocation}
                onChange={(e) => setEventLocation(e.target.value)}
                placeholder="e.g. Maa Mangala Temple Mandap, Kakatpur"
                className="w-full text-xs p-2.5 border border-stone-200 rounded-xl outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1">
                Offered Budget / Fee
              </label>
              <input
                type="text"
                value={budget}
                onChange={(e) => setBudget(e.target.value)}
                placeholder="e.g. ₹15,000"
                className="w-full text-xs p-2.5 border border-stone-200 rounded-xl outline-none"
              />
            </div>
          </div>

          {/* Message / Requirements */}
          <div>
            <label className="block text-xs font-semibold text-stone-700 mb-1">
              Special Requests or Program Notes
            </label>
            <textarea
              rows={3}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder="Provide event details, sound arrangement status, duration required, or special song/dance requests..."
              className="w-full text-xs p-2.5 border border-stone-200 rounded-xl outline-none focus:ring-2 focus:ring-amber-500/20"
            />
          </div>

          <div className="pt-2 flex items-center justify-end gap-2">
            <Button variant="outline" type="button" onClick={handleModalClose}>
              Cancel
            </Button>
            <Button
              variant="primary"
              type="submit"
              disabled={submitting}
              className="py-2.5 px-5 shadow-md flex items-center gap-1.5"
            >
              <Send className="w-3.5 h-3.5" />
              <span>{submitting ? 'Submitting...' : 'Send Enquiry'}</span>
            </Button>
          </div>
        </form>
      )}
    </Modal>
  );
};

export default BookingModal;
