/**
 * Seed script — Run this once from the browser console (when logged in as admin)
 * to populate demo data in Firestore.
 * 
 * Usage: Import and call seedDemoData() from the dashboard, or paste in console.
 */
import { db } from './firebase.js';
import { collection, addDoc, Timestamp, serverTimestamp } from 'firebase/firestore';

export async function seedDemoData() {
  const now = new Date();

  // ===========================
  // DEMO CLASSES
  // ===========================
  const classes = [
    {
      name: 'Yoga for Kids',
      instructor: 'Ms. Rivera',
      location: 'Studio A',
      dateTime: Timestamp.fromDate(addHours(now, 3)),
      duration: 45,
      capacity: 15,
      enrolled: 12,
      status: 'upcoming',
      description: 'A gentle intro to yoga for children ages 4-8.',
    },
    {
      name: 'Arts & Crafts Hour',
      instructor: 'Mr. Chen',
      location: 'Craft Room',
      dateTime: Timestamp.fromDate(addHours(now, 6)),
      duration: 60,
      capacity: 20,
      enrolled: 20,
      status: 'full',
      description: 'Creative arts and crafts projects for all ages.',
    },
    {
      name: 'Little Scientists Lab',
      instructor: 'Dr. Patel',
      location: 'Lab Room B',
      dateTime: Timestamp.fromDate(addHours(now, 24)),
      duration: 60,
      capacity: 12,
      enrolled: 8,
      status: 'upcoming',
      description: 'Hands-on science experiments for curious minds.',
    },
    {
      name: 'Story Time Adventures',
      instructor: 'Ms. Thompson',
      location: 'Library',
      dateTime: Timestamp.fromDate(addHours(now, 48)),
      duration: 30,
      capacity: 25,
      enrolled: 15,
      status: 'upcoming',
      description: 'Interactive storytelling session with activities.',
    },
    {
      name: 'Swimming Basics',
      instructor: 'Coach Davis',
      location: 'Pool Area',
      dateTime: Timestamp.fromDate(addHours(now, 5)),
      duration: 45,
      capacity: 10,
      enrolled: 10,
      status: 'cancelled',
      description: 'Beginner swim lessons — cancelled due to maintenance.',
    },
    {
      name: 'Music & Movement',
      instructor: 'Ms. Jackson',
      location: 'Dance Studio',
      dateTime: Timestamp.fromDate(addHours(now, 30)),
      duration: 45,
      capacity: 18,
      enrolled: 14,
      status: 'rescheduled',
      description: 'Rhythm, dance, and musical instruments for ages 3-6.',
    },
    {
      name: 'Math Explorers',
      instructor: 'Mr. Kim',
      location: 'Classroom 102',
      dateTime: Timestamp.fromDate(addHours(now, 72)),
      duration: 50,
      capacity: 16,
      enrolled: 6,
      status: 'upcoming',
      description: 'Fun math games and problem-solving activities.',
    },
    {
      name: 'Outdoor Nature Walk',
      instructor: 'Ms. Green',
      location: 'Garden Trail',
      dateTime: Timestamp.fromDate(addHours(now, 50)),
      duration: 60,
      capacity: 20,
      enrolled: 11,
      status: 'upcoming',
      description: 'Explore nature with guided activities in the garden.',
    },
  ];

  // ===========================
  // DEMO ANNOUNCEMENTS
  // ===========================
  const announcements = [
    {
      title: '🏊 Pool Closed for Maintenance',
      message: 'The pool area will be closed from April 8-10 for scheduled maintenance. All swimming classes during this period have been cancelled. We apologize for the inconvenience.',
      priority: 'high',
      createdByName: 'Admin Staff',
    },
    {
      title: '🎨 New Art Supplies Arriving!',
      message: 'We are excited to announce that brand new art supplies will be arriving next week. The Arts & Crafts classes will have even more materials to work with!',
      priority: 'medium',
      createdByName: 'Mr. Chen',
    },
    {
      title: '📅 Spring Schedule Changes',
      message: 'The spring schedule will take effect starting April 15. Some class times have shifted. Please review the updated schedule in the Classes section.',
      priority: 'high',
      createdByName: 'Admin Staff',
    },
    {
      title: '🎉 Summer Camp Registration Open',
      message: 'Registration for the June Bug Summer Camp is now open! Early bird registration ends April 30. Contact the front desk for details and pricing.',
      priority: 'medium',
      createdByName: 'Admin Staff',
    },
    {
      title: '🧹 Clean-Up Day Volunteers Needed',
      message: 'We are organizing a community clean-up day on April 20. Volunteers are welcome! Light refreshments will be provided.',
      priority: 'low',
      createdByName: 'Ms. Thompson',
    },
  ];

  console.log('🌱 Seeding demo data...');

  try {
    for (const cls of classes) {
      await addDoc(collection(db, 'classes'), {
        ...cls,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
        createdBy: 'seed',
      });
    }
    console.log(`✅ Added ${classes.length} demo classes`);

    for (const ann of announcements) {
      await addDoc(collection(db, 'announcements'), {
        ...ann,
        createdAt: serverTimestamp(),
        createdBy: 'seed',
      });
    }
    console.log(`✅ Added ${announcements.length} demo announcements`);
    console.log('🎉 Demo data seeded successfully!');
  } catch (err) {
    console.error('❌ Error seeding data:', err);
    throw err;
  }
}

function addHours(date, hours) {
  return new Date(date.getTime() + hours * 3600000);
}
