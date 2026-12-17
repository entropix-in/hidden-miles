import type { RichFields } from "@/lib/rich-fields";
export const site = {
  name: "Hidden Miles",
  legalName: "Hidden Miles Holidays Pvt. Ltd.",
  tagline: "Offbeat journeys, thoughtfully planned",
  description:
    "Thoughtfully crafted group tours, family holidays, honeymoons and bespoke escapes across India and the world. Travel with experts who treat you like family.",
  url: process.env.NEXT_PUBLIC_SITE_URL ?? "https://hiddenmiles.in",
  phone: "+91 98204 12345",
  phoneHref: "tel:+919820412345",
  whatsappNumber: "919820412345",
  whatsappHref:
    "https://wa.me/919820412345?text=Hi%20Hidden Miles!%20I'd%20like%20to%20plan%20a%20holiday.",
  email: "hello@hiddenmiles.in",
  emailHref: "mailto:hello@hiddenmiles.in",
  address: "302, Meridian House, Andheri East, Mumbai 400069",
  hours: "Mon–Sat, 9:30 am – 7:00 pm",
  socials: [
    { label: "Instagram", href: "https://instagram.com" },
    { label: "Facebook", href: "https://facebook.com" },
    { label: "YouTube", href: "https://youtube.com" },
  ],
};

export const stats = [
  { value: "42", suffix: "yrs", label: "Crafting holidays" },
  { value: "1.2", suffix: "M+", label: "Travellers hosted" },
  { value: "500", suffix: "+", label: "Expert tour leaders" },
  { value: "60", suffix: "+", label: "Destinations worldwide" },
];

export type NavLink = {
  label: string;
  href: string;
  children?: Array<{
    label: string;
    href: string;
    description?: string;
    group?: string;
  }>;
};

export const navLinks: NavLink[] = [
  {
    // Mega menu: group departures, speciality tours and private tours side by side.
    label: "Tours",
    href: "/tours",
    children: [
      { group: "Group Tours", label: "All Group Tours", href: "/tours?type=group", description: "Fixed departures with a tour leader" },
      { group: "Group Tours", label: "Indian Group Tours", href: "/tours?type=group&region=India", description: "Himalayas, backwaters, deserts and islands" },
      { group: "Group Tours", label: "International Group Tours", href: "/tours?type=group&region=International", description: "Europe, Asia and the Indian Ocean" },
      { group: "Group Tours", label: "Women's Special", href: "/tours?experience=women", description: "Women-led groups, designed for women" },
      { group: "Speciality Tours", label: "Honeymoons & Celebrations", href: "/speciality-tours/honeymoon", description: "Private villas and romantic escapes" },
      { group: "Speciality Tours", label: "Spiritual Journeys", href: "/speciality-tours/spiritual", description: "Temple trails and meaningful yatras" },
      { group: "Speciality Tours", label: "Family Holidays", href: "/speciality-tours/family", description: "Easy pacing for every generation" },
      { group: "Speciality Tours", label: "Himalayan Adventures", href: "/speciality-tours/adventure", description: "High passes and small groups" },
      { group: "Speciality Tours", label: "Luxury Escapes", href: "/speciality-tours/luxury", description: "Five-star stays and private guides" },
      { group: "Speciality Tours", label: "View all Speciality Tours", href: "/speciality-tours" },
      { group: "Private Tours", label: "All Private Tours", href: "/tours?type=private", description: "Any day, just your group" },
      { group: "Private Tours", label: "Indian Private Tours", href: "/tours?type=private&region=India", description: "Standard, Deluxe and Premium" },
      { group: "Private Tours", label: "International Private Tours", href: "/tours?type=private&region=International", description: "Your own car, guide and pace" },
    ],
  },
  { label: "Private Tours", href: "/tours?type=private" },
  {
    label: "Group Tours",
    href: "/tours",
    children: [
      {
        label: "All Group Tours",
        href: "/tours",
        description: "Every departure, in one place",
      },
      {
        label: "Indian Group Tours",
        href: "/tours?region=India",
        description: "Himalayas, backwaters, deserts and islands",
      },
      {
        label: "International Group Tours",
        href: "/tours?region=International",
        description: "Europe, Asia and the Indian Ocean",
      },
      {
        label: "Women's Special",
        href: "/tours?experience=women",
        description: "Women-led groups, designed for women",
      },
    ],
  },
  {
    label: "Speciality Tours",
    href: "/speciality-tours",
    children: [
      {
        label: "Women's Special",
        href: "/speciality-tours/women",
        description: "Safe, welcoming women-only groups",
      },
      {
        label: "Honeymoons & Celebrations",
        href: "/speciality-tours/honeymoon",
        description: "Private villas and romantic escapes",
      },
      {
        label: "Spiritual Journeys",
        href: "/speciality-tours/spiritual",
        description: "Temple trails and meaningful yatras",
      },
      {
        label: "Family Holidays",
        href: "/speciality-tours/family",
        description: "Easy pacing for every generation",
      },
      {
        label: "Himalayan Adventures",
        href: "/speciality-tours/adventure",
        description: "High passes and small groups",
      },
      {
        label: "Luxury Escapes",
        href: "/speciality-tours/luxury",
        description: "Five-star stays and private guides",
      },
      {
        label: "View all Speciality Tours",
        href: "/speciality-tours",
      },
    ],
  },
  { label: "Destinations", href: "/destinations" },
  { label: "Personalised", href: "/personalised" },
  {
    label: "Business",
    href: "/corporate",
    children: [
      {
        label: "Corporate Travel",
        href: "/corporate",
        description: "Offsites, incentives and team retreats",
      },
      {
        label: "MICE",
        href: "/mice",
        description: "Meetings, conferences and events",
      },
      {
        label: "B2B Travel Partnerships",
        href: "/b2b-partnerships",
        description: "Sell, white-label or partner with us",
      },
      {
        label: "Travel Agent Registration",
        href: "/travel-agent-registration",
        description: "Join as an agent partner",
      },
    ],
  },
  {
    label: "More",
    href: "/about",
    children: [
      {
        label: "Experiences",
        href: "/experiences",
        description: "Photography, food, wildlife and culture",
      },
      {
        label: "About Us",
        href: "/about",
        description: "Four decades of hidden miles",
      },
      {
        label: "Guest Stories",
        href: "/testimonials",
        description: "Travellers in their own words",
      },
      {
        label: "Contact Us",
        href: "/contact",
        description: "Talk to a real person",
      },
    ],
  },
];

export const trustPoints = [
  {
    title: "All-inclusive pricing",
    description: "Flights, stays, meals and sightseeing in one clear price.",
  },
  {
    title: "Expert tour leaders",
    description: "Full-time, multilingual leaders with you end to end.",
  },
  {
    title: "24×7 travel support",
    description: "Real humans on call, before and during your holiday.",
  },
  {
    title: "Flexible payments",
    description: "Book with a small deposit and pay in easy EMIs.",
  },
];

export type Testimonial = {
  richFields?: RichFields;
  name: string;
  city: string;
  tour: string;
  rating: number;
  quote: string;
  createdAt?: number;
};

export const testimonials: Testimonial[] = [
  {
    name: "Ananya Deshpande",
    city: "Pune",
    tour: "Magical Kashmir",
    rating: 5,
    quote:
      "Our tour leader felt like family by day two. Every hotel, every meal and every shikara ride was arranged beautifully. Kashmir has our heart, and Hidden Miles made it effortless.",
  },
  {
    name: "Rohan & Meera Shah",
    city: "Mumbai",
    tour: "Bali Bliss Honeymoon",
    rating: 5,
    quote:
      "We wanted a honeymoon that was equal parts adventure and quiet. The team listened, tweaked the itinerary twice, and gave us a trip we will talk about for decades.",
  },
  {
    name: "Lakshmi Iyer",
    city: "Bengaluru",
    tour: "Keralam Women's Special",
    rating: 5,
    quote:
      "Travelling with a group of women felt safe, joyful and incredibly easy. The little surprises, from a spice plantation lunch to a sunset cruise, made it special.",
  },
  {
    name: "Vikram Malhotra",
    city: "Delhi",
    tour: "Best of Europe",
    rating: 5,
    quote:
      "Twelve days, four countries, zero stress. The pace was perfect and the optional experiences were worth every rupee. Our teens still say it was the best holiday ever.",
  },
  {
    name: "Farida Qureshi",
    city: "Hyderabad",
    tour: "Sri Lanka Ramayana Trail",
    rating: 5,
    quote:
      "A deeply meaningful yatra with comfortable stays and a guide who knew every story behind every temple. My parents were cared for like their own family.",
  },
  {
    name: "Sanjay Kulkarni",
    city: "Nagpur",
    tour: "Ladakh Winter Wonderland",
    rating: 5,
    quote:
      "Frozen Pangong, snow leopards and hand-warming thukpa. The team handled altitude, weather and every little detail so we could simply soak it all in.",
  },
  {
    name: "Priya Nair",
    city: "Kochi",
    tour: "Maldives Overwater Escape",
    rating: 5,
    quote:
      "Our overwater villa was exactly as promised, and the team arranged a private sandbank dinner we will never forget. It was the easiest honeymoon we could have asked for.",
  },
  {
    name: "Arjun Rao",
    city: "Hyderabad",
    tour: "Northern Lights & Iceland",
    rating: 4,
    quote:
      "We saw the aurora on our second night and the glacier walk was superb. The weather changed plans twice, but our leader handled everything without any fuss.",
  },
  {
    name: "Meera Joshi",
    city: "Mumbai",
    tour: "Royal Rajasthan",
    rating: 5,
    quote:
      "Palace hotels, a camel ride at sunset and the warmest local guides. Rajasthan felt grand without ever feeling rushed, which is exactly what we wanted.",
  },
  {
    name: "Kabir Mehta",
    city: "Ahmedabad",
    tour: "Japan Cherry Blossom",
    rating: 5,
    quote:
      "The timing was perfect for the blossoms. Our leader knew the quiet lanes, the best ramen counters and exactly where to stand for the temple photographs.",
  },
  {
    name: "Ritu Bansal",
    city: "Jaipur",
    tour: "Shimla Manali with Kasauli",
    rating: 4,
    quote:
      "A lovely, easy mountain week with our children. The hotels were comfortable, the drives were scenic, and there was enough free time to simply breathe.",
  },
  {
    name: "Joanne D'Souza",
    city: "Goa",
    tour: "Andaman with Swaraj Dweep",
    rating: 5,
    quote:
      "Crystal water, easy snorkelling and a group that felt like friends by day three. Hidden Miles took care of every transfer and every little island detail.",
  },
  {
    name: "Nikhil Rao",
    city: "Chennai",
    tour: "Dubai with Abu Dhabi",
    rating: 5,
    quote:
      "The desert evening and the mosque visit were both beautifully organised. It was a short trip, but we came home feeling we had truly seen both cities.",
  },
  {
    name: "Divya Menon",
    city: "Kochi",
    tour: "Keralam Kanyakumari",
    rating: 5,
    quote:
      "The backwaters, the temple towns and the food stops were all thoughtfully chosen. My parents especially loved the gentle pace and the caring guide.",
  },
  {
    name: "Ayesha Khan",
    city: "Lucknow",
    tour: "Best of Europe",
    rating: 5,
    quote:
      "Four countries without a single stressful transfer. The itinerary was full but never frantic, and the optional experiences were genuinely worth adding.",
  },
  {
    name: "Sneha Kulkarni",
    city: "Pune",
    tour: "Keralam Women's Special",
    rating: 5,
    quote:
      "A warm, safe group of women and a leader who made every day feel easy. I came home with new friends and a long list of places I want to revisit.",
  },
  {
    name: "Rahul Verma",
    city: "Gurugram",
    tour: "Meghalaya & Assam Explorer",
    rating: 4,
    quote:
      "Living root bridges, tea estates and that Brahmaputra sunset. A beautifully green week with just the right amount of walking and plenty of good food.",
  },
  {
    name: "Karan Sethi",
    city: "Delhi",
    tour: "Swiss Paris & Amsterdam",
    rating: 5,
    quote:
      "The trains, the lake towns and the little cafés were all planned perfectly. Our tour leader kept the group moving while making it feel completely unhurried.",
  },
];
