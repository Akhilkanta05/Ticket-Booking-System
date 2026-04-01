export interface Show {
  id: string;
  title: string;
  description: string;
  genre: string;
  duration: string;
  posterUrl: string;
  price: number;
  startTime: string;
}

export interface Seat {
  id: string;
  showId: string;
  row: string;
  number: number;
  status: 'available' | 'booked' | 'reserved';
  userId?: string;
}

export interface Booking {
  id: string;
  userId: string;
  showId: string;
  seatIds: string[];
  totalPrice: number;
  timestamp: any;
}

export interface UserProfile {
  uid: string;
  displayName: string;
  email: string;
  photoUrl?: string;
  role: 'user' | 'admin';
}
