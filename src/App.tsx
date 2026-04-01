import React, { useState, useEffect } from 'react';
import { 
  BrowserRouter as Router, 
  Routes, 
  Route, 
  Link, 
  useNavigate, 
  useParams 
} from 'react-router-dom';
import { 
  auth, 
  db, 
  googleProvider, 
  signInWithPopup, 
  signOut, 
  collection, 
  doc, 
  getDoc, 
  getDocs, 
  onSnapshot, 
  query, 
  where, 
  orderBy, 
  addDoc, 
  updateDoc, 
  serverTimestamp,
  setDoc
} from './firebase';
import { onAuthStateChanged, User } from 'firebase/auth';
import { Show, Seat, Booking, UserProfile } from './types';
import { getShowSummary } from './services/gemini';
import { 
  Ticket, 
  User as UserIcon, 
  LogOut, 
  ChevronRight, 
  Calendar, 
  Clock, 
  MapPin, 
  Info, 
  CheckCircle2,
  AlertCircle,
  Loader2,
  Plus
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import { format } from 'date-fns';

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

// --- Components ---

const Navbar = ({ user, userProfile }: { user: User | null, userProfile: UserProfile | null }) => {
  const handleLogin = async () => {
    try {
      const result = await signInWithPopup(auth, googleProvider);
      const user = result.user;
      
      // Check if user profile exists, if not create it
      const userRef = doc(db, 'users', user.uid);
      const userSnap = await getDoc(userRef);
      
      if (!userSnap.exists()) {
        await setDoc(userRef, {
          displayName: user.displayName || 'Anonymous',
          email: user.email || '',
          photoUrl: user.photoURL || '',
          role: 'user'
        });
      }
    } catch (error) {
      console.error("Login Error:", error);
    }
  };

  return (
    <nav className="bg-white/80 backdrop-blur-md border-b border-gray-200 sticky top-0 z-50">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex justify-between h-16 items-center">
          <Link to="/" className="flex items-center gap-2">
            <div className="bg-orange-600 p-2 rounded-lg">
              <Ticket className="text-white w-6 h-6" />
            </div>
            <span className="text-xl font-bold tracking-tight text-gray-900">ShowTime</span>
          </Link>

          <div className="flex items-center gap-4">
            {user ? (
              <div className="flex items-center gap-4">
                <Link to="/my-bookings" className="text-sm font-medium text-gray-600 hover:text-orange-600 transition-colors">
                  My Bookings
                </Link>
                <div className="flex items-center gap-2 bg-gray-100 px-3 py-1.5 rounded-full border border-gray-200">
                  <img src={user.photoURL || ''} alt="" className="w-6 h-6 rounded-full" referrerPolicy="no-referrer" />
                  <span className="text-sm font-medium text-gray-700 hidden sm:inline">{user.displayName}</span>
                  <button 
                    onClick={() => signOut(auth)}
                    className="p-1 hover:text-red-600 transition-colors"
                  >
                    <LogOut className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ) : (
              <button 
                onClick={handleLogin}
                className="bg-gray-900 text-white px-6 py-2 rounded-full text-sm font-medium hover:bg-gray-800 transition-all active:scale-95 flex items-center gap-2"
              >
                <UserIcon className="w-4 h-4" />
                Sign In
              </button>
            )}
          </div>
        </div>
      </div>
    </nav>
  );
};

const ShowCard = ({ show }: { show: Show }) => {
  const [summary, setSummary] = useState<string>('');

  useEffect(() => {
    getShowSummary(show.title, show.description).then(setSummary);
  }, [show.title, show.description]);

  return (
    <Link to={`/show/${show.id}`}>
      <motion.div 
        whileHover={{ y: -4 }}
        className="group bg-white rounded-2xl overflow-hidden border border-gray-200 shadow-sm hover:shadow-xl transition-all duration-300"
      >
        <div className="aspect-[2/3] relative overflow-hidden">
          <img 
            src={show.posterUrl} 
            alt={show.title} 
            className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-110"
            referrerPolicy="no-referrer"
          />
          <div className="absolute top-4 right-4 bg-white/90 backdrop-blur px-3 py-1 rounded-full text-xs font-bold text-orange-600 shadow-sm">
            {show.genre}
          </div>
        </div>
        <div className="p-5">
          <h3 className="text-lg font-bold text-gray-900 mb-1 line-clamp-1">{show.title}</h3>
          <p className="text-sm text-gray-500 mb-3 italic line-clamp-2">"{summary}"</p>
          <div className="flex items-center justify-between mt-4">
            <div className="flex items-center gap-1 text-gray-600 text-sm">
              <Clock className="w-4 h-4" />
              <span>{show.duration}</span>
            </div>
            <span className="text-lg font-black text-gray-900">${show.price}</span>
          </div>
        </div>
      </motion.div>
    </Link>
  );
};

const SeatSelector = ({ showId, price, onComplete }: { showId: string, price: number, onComplete: (selectedSeats: string[], total: number) => void }) => {
  const [seats, setSeats] = useState<Seat[]>([]);
  const [selectedSeats, setSelectedSeats] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const q = query(collection(db, `shows/${showId}/seats`), orderBy('row'), orderBy('number'));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const seatData = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Seat));
      setSeats(seatData);
      setLoading(false);
    });
    return () => unsubscribe();
  }, [showId]);

  const toggleSeat = (seatId: string, status: string) => {
    if (status !== 'available') return;
    setSelectedSeats(prev => 
      prev.includes(seatId) ? prev.filter(id => id !== seatId) : [...prev, seatId]
    );
  };

  if (loading) return <div className="flex justify-center p-12"><Loader2 className="animate-spin text-orange-600" /></div>;

  const rows = Array.from(new Set(seats.map(s => s.row))).sort();

  return (
    <div className="space-y-8">
      <div className="flex justify-center mb-12">
        <div className="w-full max-w-md h-2 bg-gray-300 rounded-full relative">
          <div className="absolute -top-6 left-1/2 -translate-x-1/2 text-xs font-bold text-gray-400 uppercase tracking-widest">Screen</div>
          <div className="absolute top-0 left-0 w-full h-full bg-gradient-to-b from-orange-200 to-transparent blur-xl opacity-50"></div>
        </div>
      </div>

      <div className="grid gap-4 justify-center">
        {rows.map(row => (
          <div key={row} className="flex items-center gap-4">
            <span className="w-6 text-xs font-bold text-gray-400">{row}</span>
            <div className="flex gap-2">
              {seats.filter(s => s.row === row).map(seat => (
                <button
                  key={seat.id}
                  onClick={() => toggleSeat(seat.id, seat.status)}
                  disabled={seat.status !== 'available'}
                  className={cn(
                    "w-8 h-8 rounded-lg text-[10px] font-bold transition-all duration-200 flex items-center justify-center border",
                    seat.status === 'booked' && "bg-gray-200 border-gray-300 text-gray-400 cursor-not-allowed",
                    seat.status === 'available' && !selectedSeats.includes(seat.id) && "bg-white border-gray-200 text-gray-600 hover:border-orange-400 hover:bg-orange-50",
                    selectedSeats.includes(seat.id) && "bg-orange-600 border-orange-700 text-white scale-110 shadow-lg shadow-orange-200"
                  )}
                >
                  {seat.number}
                </button>
              ))}
            </div>
          </div>
        ))}
      </div>

      <div className="flex justify-center gap-6 pt-8 border-t border-gray-100">
        <div className="flex items-center gap-2">
          <div className="w-4 h-4 rounded bg-white border border-gray-200"></div>
          <span className="text-xs text-gray-500">Available</span>
        </div>
        <div className="flex items-center gap-2">
          <div className="w-4 h-4 rounded bg-orange-600"></div>
          <span className="text-xs text-gray-500">Selected</span>
        </div>
        <div className="flex items-center gap-2">
          <div className="w-4 h-4 rounded bg-gray-200"></div>
          <span className="text-xs text-gray-500">Booked</span>
        </div>
      </div>

      {selectedSeats.length > 0 && (
        <motion.div 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="bg-gray-900 text-white p-6 rounded-2xl flex items-center justify-between"
        >
          <div>
            <p className="text-xs text-gray-400 uppercase font-bold tracking-wider mb-1">Selected Seats</p>
            <p className="text-lg font-bold">{selectedSeats.length} Seats • ${selectedSeats.length * price}</p>
          </div>
          <button 
            onClick={() => onComplete(selectedSeats, selectedSeats.length * price)}
            className="bg-orange-600 hover:bg-orange-500 px-8 py-3 rounded-xl font-bold transition-colors active:scale-95"
          >
            Confirm Booking
          </button>
        </motion.div>
      )}
    </div>
  );
};

// --- Pages ---

const HomePage = () => {
  const [shows, setShows] = useState<Show[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const q = query(collection(db, 'shows'), orderBy('startTime'));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      setShows(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Show)));
      setLoading(false);
    });
    return () => unsubscribe();
  }, []);

  if (loading) return <div className="min-h-screen flex items-center justify-center"><Loader2 className="animate-spin w-12 h-12 text-orange-600" /></div>;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
      <header className="mb-12">
        <h1 className="text-4xl font-black text-gray-900 mb-4">Now Showing</h1>
        <p className="text-gray-500 max-w-2xl">Discover the latest performances, movies, and events. Book your perfect seat in seconds.</p>
      </header>

      {shows.length === 0 ? (
        <div className="text-center py-24 bg-gray-50 rounded-3xl border-2 border-dashed border-gray-200">
          <Ticket className="w-16 h-16 text-gray-300 mx-auto mb-4" />
          <h3 className="text-xl font-bold text-gray-900 mb-2">No shows available</h3>
          <p className="text-gray-500">Check back later or seed some sample data if you're an admin.</p>
          <SeedDataButton />
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8">
          {shows.map(show => (
            <ShowCard key={show.id} show={show} />
          ))}
        </div>
      )}
    </div>
  );
};

const ShowDetailPage = ({ user }: { user: User | null }) => {
  const { id } = useParams();
  const navigate = useNavigate();
  const [show, setShow] = useState<Show | null>(null);
  const [loading, setLoading] = useState(true);
  const [bookingStatus, setBookingStatus] = useState<'idle' | 'booking' | 'success' | 'error'>('idle');

  useEffect(() => {
    if (!id) return;
    const docRef = doc(db, 'shows', id);
    getDoc(docRef).then(snap => {
      if (snap.exists()) setShow({ id: snap.id, ...snap.data() } as Show);
      setLoading(false);
    });
  }, [id]);

  const handleBooking = async (selectedSeats: string[], total: number) => {
    if (!user || !show || !id) return;
    setBookingStatus('booking');
    try {
      // 1. Create Booking record
      const bookingRef = await addDoc(collection(db, 'bookings'), {
        userId: user.uid,
        showId: id,
        seatIds: selectedSeats,
        totalPrice: total,
        timestamp: serverTimestamp()
      });

      // 2. Update individual seats
      const seatUpdates = selectedSeats.map(seatId => 
        updateDoc(doc(db, `shows/${id}/seats`, seatId), {
          status: 'booked',
          userId: user.uid
        })
      );
      await Promise.all(seatUpdates);

      setBookingStatus('success');
      setTimeout(() => navigate('/my-bookings'), 2000);
    } catch (error) {
      console.error("Booking Error:", error);
      setBookingStatus('error');
    }
  };

  if (loading) return <div className="min-h-screen flex items-center justify-center"><Loader2 className="animate-spin w-12 h-12 text-orange-600" /></div>;
  if (!show) return <div className="text-center py-24">Show not found</div>;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-12">
        {/* Show Info */}
        <div className="lg:col-span-1 space-y-8">
          <div className="aspect-[2/3] rounded-3xl overflow-hidden shadow-2xl shadow-orange-100 border border-gray-100">
            <img src={show.posterUrl} alt={show.title} className="w-full h-full object-cover" referrerPolicy="no-referrer" />
          </div>
          <div>
            <h1 className="text-3xl font-black text-gray-900 mb-4">{show.title}</h1>
            <div className="flex flex-wrap gap-4 mb-6">
              <div className="flex items-center gap-2 text-sm font-medium text-gray-600 bg-gray-100 px-3 py-1.5 rounded-full">
                <Calendar className="w-4 h-4" />
                {format(new Date(show.startTime), 'MMM d, yyyy • h:mm a')}
              </div>
              <div className="flex items-center gap-2 text-sm font-medium text-gray-600 bg-gray-100 px-3 py-1.5 rounded-full">
                <Clock className="w-4 h-4" />
                {show.duration}
              </div>
              <div className="flex items-center gap-2 text-sm font-medium text-gray-600 bg-gray-100 px-3 py-1.5 rounded-full">
                <Info className="w-4 h-4" />
                {show.genre}
              </div>
            </div>
            <p className="text-gray-600 leading-relaxed">{show.description}</p>
          </div>
        </div>

        {/* Seat Selection */}
        <div className="lg:col-span-2 bg-white rounded-3xl border border-gray-200 p-8 shadow-sm">
          <div className="flex items-center justify-between mb-8">
            <h2 className="text-2xl font-bold text-gray-900">Select Seats</h2>
            <div className="text-right">
              <p className="text-xs text-gray-400 uppercase font-bold tracking-widest">Price per seat</p>
              <p className="text-2xl font-black text-orange-600">${show.price}</p>
            </div>
          </div>

          {user ? (
            <SeatSelector showId={show.id} price={show.price} onComplete={handleBooking} />
          ) : (
            <div className="text-center py-24 bg-gray-50 rounded-2xl border border-dashed border-gray-200">
              <UserIcon className="w-12 h-12 text-gray-300 mx-auto mb-4" />
              <h3 className="text-lg font-bold text-gray-900 mb-2">Sign in to book seats</h3>
              <p className="text-sm text-gray-500 mb-6">You need an account to manage your reservations.</p>
              <button 
                onClick={() => signInWithPopup(auth, googleProvider)}
                className="bg-gray-900 text-white px-8 py-3 rounded-xl font-bold hover:bg-gray-800 transition-all active:scale-95"
              >
                Sign In with Google
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Booking Overlay */}
      <AnimatePresence>
        {bookingStatus !== 'idle' && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[100] bg-white/90 backdrop-blur-sm flex items-center justify-center p-4"
          >
            <motion.div 
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              className="bg-white p-12 rounded-3xl shadow-2xl border border-gray-100 text-center max-w-sm w-full"
            >
              {bookingStatus === 'booking' && (
                <>
                  <Loader2 className="w-16 h-16 text-orange-600 animate-spin mx-auto mb-6" />
                  <h3 className="text-2xl font-bold text-gray-900 mb-2">Processing...</h3>
                  <p className="text-gray-500">Securing your seats. Please don't refresh.</p>
                </>
              )}
              {bookingStatus === 'success' && (
                <>
                  <CheckCircle2 className="w-16 h-16 text-green-500 mx-auto mb-6" />
                  <h3 className="text-2xl font-bold text-gray-900 mb-2">Booking Confirmed!</h3>
                  <p className="text-gray-500">Your tickets are ready. Redirecting to your bookings...</p>
                </>
              )}
              {bookingStatus === 'error' && (
                <>
                  <AlertCircle className="w-16 h-16 text-red-500 mx-auto mb-6" />
                  <h3 className="text-2xl font-bold text-gray-900 mb-2">Oops!</h3>
                  <p className="text-gray-500">Something went wrong. Please try again.</p>
                  <button onClick={() => setBookingStatus('idle')} className="mt-8 text-orange-600 font-bold">Try Again</button>
                </>
              )}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

const MyBookingsPage = ({ user }: { user: User | null }) => {
  const [bookings, setBookings] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) return;
    const q = query(collection(db, 'bookings'), where('userId', '==', user.uid), orderBy('timestamp', 'desc'));
    const unsubscribe = onSnapshot(q, async (snapshot) => {
      const bookingData = await Promise.all(snapshot.docs.map(async (bookingDoc) => {
        const data = bookingDoc.data();
        const showSnap = await getDoc(doc(db, 'shows', data.showId));
        return {
          id: bookingDoc.id,
          ...data,
          show: showSnap.exists() ? { id: showSnap.id, ...showSnap.data() } : null
        };
      }));
      setBookings(bookingData);
      setLoading(false);
    });
    return () => unsubscribe();
  }, [user]);

  if (!user) return <div className="text-center py-24">Please sign in to view your bookings.</div>;
  if (loading) return <div className="min-h-screen flex items-center justify-center"><Loader2 className="animate-spin w-12 h-12 text-orange-600" /></div>;

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
      <h1 className="text-3xl font-black text-gray-900 mb-12">My Tickets</h1>

      {bookings.length === 0 ? (
        <div className="text-center py-24 bg-gray-50 rounded-3xl border-2 border-dashed border-gray-200">
          <Ticket className="w-16 h-16 text-gray-300 mx-auto mb-4" />
          <h3 className="text-xl font-bold text-gray-900 mb-2">No bookings yet</h3>
          <p className="text-gray-500 mb-8">Your future adventures will appear here.</p>
          <Link to="/" className="bg-orange-600 text-white px-8 py-3 rounded-xl font-bold hover:bg-orange-500 transition-all">
            Browse Shows
          </Link>
        </div>
      ) : (
        <div className="space-y-6">
          {bookings.map(booking => (
            <motion.div 
              key={booking.id}
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              className="bg-white rounded-3xl border border-gray-200 overflow-hidden flex flex-col sm:flex-row shadow-sm hover:shadow-md transition-shadow"
            >
              <div className="w-full sm:w-48 h-48 sm:h-auto overflow-hidden">
                <img src={booking.show?.posterUrl} alt="" className="w-full h-full object-cover" referrerPolicy="no-referrer" />
              </div>
              <div className="p-8 flex-1 flex flex-col justify-between">
                <div>
                  <div className="flex justify-between items-start mb-2">
                    <h3 className="text-xl font-bold text-gray-900">{booking.show?.title}</h3>
                    <span className="text-xs font-bold text-orange-600 bg-orange-50 px-2 py-1 rounded uppercase tracking-widest">Confirmed</span>
                  </div>
                  <div className="flex flex-wrap gap-4 text-sm text-gray-500 mb-4">
                    <div className="flex items-center gap-1">
                      <Calendar className="w-4 h-4" />
                      {booking.show?.startTime && format(new Date(booking.show.startTime), 'MMM d, yyyy')}
                    </div>
                    <div className="flex items-center gap-1">
                      <Ticket className="w-4 h-4" />
                      {booking.seatIds.length} Seats
                    </div>
                  </div>
                </div>
                <div className="flex items-center justify-between pt-6 border-t border-gray-100">
                  <div className="text-xs text-gray-400">
                    Booking ID: <span className="font-mono">{booking.id.slice(0, 8)}</span>
                  </div>
                  <div className="text-xl font-black text-gray-900">${booking.totalPrice}</div>
                </div>
              </div>
            </motion.div>
          ))}
        </div>
      )}
    </div>
  );
};

const SeedDataButton = () => {
  const [seeding, setSeeding] = useState(false);

  const seed = async () => {
    setSeeding(true);
    try {
      const shows = [
        {
          title: "The Phantom of the Opera",
          description: "A young soprano becomes the obsession of a disfigured musical genius in this legendary Broadway musical.",
          genre: "Musical",
          duration: "2h 30m",
          posterUrl: "https://picsum.photos/seed/phantom/600/900",
          price: 85,
          startTime: new Date(Date.now() + 86400000 * 2).toISOString()
        },
        {
          title: "Interstellar: Live in Concert",
          description: "Experience Hans Zimmer's masterpiece performed by a 100-piece orchestra with stunning visuals.",
          genre: "Concert",
          duration: "3h 00m",
          posterUrl: "https://picsum.photos/seed/interstellar/600/900",
          price: 120,
          startTime: new Date(Date.now() + 86400000 * 5).toISOString()
        },
        {
          title: "Cirque du Soleil: Echo",
          description: "A spectacular journey of hope, youthful empathy, and the power of intention through breathtaking acrobatics.",
          genre: "Performance",
          duration: "2h 15m",
          posterUrl: "https://picsum.photos/seed/cirque/600/900",
          price: 95,
          startTime: new Date(Date.now() + 86400000 * 3).toISOString()
        },
        {
          title: "Hamlet: A Modern Retelling",
          description: "Shakespeare's greatest tragedy reimagined for the 21st century in a high-stakes political thriller.",
          genre: "Drama",
          duration: "2h 45m",
          posterUrl: "https://picsum.photos/seed/hamlet/600/900",
          price: 65,
          startTime: new Date(Date.now() + 86400000 * 7).toISOString()
        }
      ];

      for (const show of shows) {
        const showRef = await addDoc(collection(db, 'shows'), show);
        // Add 40 seats for each show
        const rows = ['A', 'B', 'C', 'D', 'E'];
        for (const row of rows) {
          for (let i = 1; i <= 8; i++) {
            await addDoc(collection(db, `shows/${showRef.id}/seats`), {
              showId: showRef.id,
              row,
              number: i,
              status: 'available'
            });
          }
        }
      }
      alert("Database seeded successfully!");
    } catch (error) {
      console.error("Seeding Error:", error);
      alert("Error seeding database. Check console.");
    } finally {
      setSeeding(false);
    }
  };

  return (
    <button 
      onClick={seed}
      disabled={seeding}
      className="mt-8 flex items-center gap-2 text-sm font-bold text-gray-400 hover:text-orange-600 transition-colors mx-auto"
    >
      {seeding ? <Loader2 className="animate-spin w-4 h-4" /> : <Plus className="w-4 h-4" />}
      {seeding ? "Seeding..." : "Seed Sample Data"}
    </button>
  );
};

// --- Main App ---

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (u) => {
      setUser(u);
      if (u) {
        const snap = await getDoc(doc(db, 'users', u.uid));
        if (snap.exists()) setUserProfile({ uid: snap.id, ...snap.data() } as UserProfile);
      } else {
        setUserProfile(null);
      }
      setLoading(false);
    });
    return () => unsubscribe();
  }, []);

  if (loading) return <div className="min-h-screen flex items-center justify-center bg-gray-50"><Loader2 className="animate-spin w-12 h-12 text-orange-600" /></div>;

  return (
    <Router>
      <div className="min-h-screen bg-gray-50 font-sans text-gray-900">
        <Navbar user={user} userProfile={userProfile} />
        
        <main>
          <Routes>
            <Route path="/" element={<HomePage />} />
            <Route path="/show/:id" element={<ShowDetailPage user={user} />} />
            <Route path="/my-bookings" element={<MyBookingsPage user={user} />} />
          </Routes>
        </main>

        <footer className="bg-white border-t border-gray-200 py-12 mt-24">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
            <div className="flex justify-center items-center gap-2 mb-4">
              <Ticket className="text-orange-600 w-5 h-5" />
              <span className="text-lg font-bold">ShowTime</span>
            </div>
            <p className="text-sm text-gray-500">© 2026 ShowTime Entertainment. All rights reserved.</p>
          </div>
        </footer>
      </div>
    </Router>
  );
}
