# Smart Timetable Generator

A beautiful, intelligent study schedule generator that creates optimized timetables based on exam dates and subject priorities.

![Timetable Generator Demo](screenshots/demo.png)

---

## 🎯 Overview

The Smart Timetable Generator is a web application that uses **logic-based algorithms** to automatically generate personalized study schedules. Unlike AI-based solutions, this uses pure logic and priority calculation to distribute study time effectively.

**[Live Demo](https://yourusername.github.io/timetable-generator/)** | **[View Screenshots](#-screenshots)**

### ✨ Key Features

- **Priority-Based Scheduling** - Automatically calculates priority based on exam proximity and difficulty
- **Intelligent Time Distribution** - Distributes study hours across subjects to optimize learning
- **Automatic Revision Days** - Reserves the day before each exam for final revision
- **Premium Dark Theme** - Modern glassmorphism design with smooth animations
- **Responsive Design** - Works perfectly on desktop, tablet, and mobile
- **Local Storage** - Saves your subjects automatically
- **Export/Print** - Print or export your timetable for offline use

---

## 🚀 Quick Start

1. **Clone the repository**
   ```bash
   git clone https://github.com/yourusername/timetable-generator.git
   cd timetable-generator
   ```

2. **Open in browser**
   ```bash
   # Simply open index.html in your browser
   # Or use a local server:
   python -m http.server 8000
   # Then visit http://localhost:8000
   ```

3. **Start using**
   - Add your subjects with exam dates
   - Set difficulty levels (1-10)
   - Configure study preferences
   - Generate your personalized timetable!

---

## 📂 Project Structure

```
timetable-generator/
├── index.html          # Main HTML structure
├── style.css           # Design system & styling
├── script.js           # Scheduling algorithm
└── README.md           # This file
```

---

## 🎨 Design Highlights

### Visual Elements

- **Dark Theme**: Deep space background with vibrant purple/indigo gradients
- **Glassmorphism Cards**: Frosted glass effects with backdrop blur
- **Animated Background**: Floating gradient orbs creating dynamic atmosphere
- **Micro-animations**: Smooth transitions on all interactive elements
- **Color-Coded Sessions**: Study (blue), Revision (orange), Break (green)

### Typography

Using **Inter** font family from Google Fonts for clean, modern readability.

---

## 🧮 How It Works

### Priority Calculation Algorithm

The scheduler calculates priority scores based on:

1. **Urgency** - Days until exam (closer = higher priority)
2. **Difficulty** - Subject difficulty rating (1-10)
3. **Study Hours Needed** - Calculated as `difficulty × 3 hours`

```javascript
priorityScore = (11 - daysUntilExam/10) × difficulty
```

### Schedule Generation Logic

1. **Sort subjects by priority** - Highest priority subjects get scheduled first
2. **Allocate daily sessions** - Based on user preferences (default: 4 hours/day)
3. **Rotate subjects** - Ensures variety, prevents burnout
4. **Insert revision days** - Full day before each exam
5. **Add break periods** - 30 minutes between sessions

---

## 📱 Screenshots

### Subject Management
![Subject Cards](screenshots/subjects.png)
*Add subjects with exam dates, difficulty levels, and view priority badges*

### Generated Timetable
![Generated Schedule](screenshots/timetable.png)
*Intelligent schedule with study sessions, revision days, and breaks*

### Responsive Design
![Mobile View](screenshots/mobile.png)
*Fully responsive on all devices*

---

## 🛠️ Tech Stack

- **HTML5** - Semantic structure
- **CSS3** - Custom properties, Grid, Flexbox, Animations
- **Vanilla JavaScript** - No frameworks or dependencies
- **LocalStorage API** - Data persistence

### Key Features

- ✅ Zero dependencies
- ✅ Pure vanilla JavaScript
- ✅ Modern ES6+ syntax
- ✅ Mobile-first responsive design
- ✅ Print-friendly styling
- ✅ SEO optimized

---

## 💡 Usage Guide

### 1. Add Subjects

- Enter subject name (e.g., "Mathematics")
- Select exam date from calendar
- Adjust difficulty slider (1-10)
- Click "Add Subject"

### 2. Configure Preferences

- **Start Date**: When to begin studying (default: today)
- **Daily Study Hours**: Total hours per day (2-12 hours)
- **Session Length**: Duration of each session (1-4 hours)

### 3. Generate Timetable

- Click "Generate Timetable" button
- Review your personalized schedule
- Export or print for offline use

### 4. Manage Subjects

- Remove individual subjects with "Remove" button
- Clear all subjects with "Clear All" button
- Data auto-saves to browser storage

---

## 🎯 Algorithm Details

### Priority System

Subjects are prioritized based on:

```
High Priority: Urgent exams (≤7 days) + High difficulty (≥7)
Medium Priority: Moderate urgency (8-14 days) OR Medium difficulty (4-6)
Low Priority: Distant exams (≥15 days) + Lower difficulty (≤3)
```

### Time Distribution

- Each subject receives study time proportional to difficulty
- Sessions rotate between subjects for better retention
- Break periods inserted between sessions
- Revision days automatically scheduled before exams

---

## 🌟 Features in Detail

### Smart Scheduling

- **Adaptive Prioritization**: Dynamically adjusts based on remaining time
- **Balanced Distribution**: Prevents overwhelming focus on one subject
- **Natural Breaks**: Built-in rest periods to prevent burnout
- **Exam Preparation**: Intensive revision day before each exam

### User Experience

- **Auto-save**: Never lose your data with LocalStorage
- **Instant Updates**: Real-time calculation and rendering
- **Visual Feedback**: Animations and transitions for all actions
- **Print Ready**: Optimized CSS for physical copies

---

## 🔧 Customization

### Modify Theme Colors

Edit CSS custom properties in `style.css`:

```css
:root {
  --accent-primary: #6366f1;    /* Primary accent color */
  --accent-secondary: #8b5cf6;  /* Secondary accent */
  --bg-primary: #0a0a0f;        /* Main background */
}
```

### Adjust Algorithm Parameters

Modify scheduling logic in `script.js`:

```javascript
// Change study hours calculation
subjectStudyHours[s.id] = {
  total: s.difficulty * 3,  // Modify multiplier
  completed: 0
};
```

---

## 📊 Browser Support

- ✅ Chrome/Edge (latest)
- ✅ Firefox (latest)
- ✅ Safari (latest)
- ✅ Opera (latest)

**Minimum Requirements**: ES6 support, LocalStorage API

---

## 🤝 Contributing

Contributions are welcome! Here's how you can help:

1. **Fork the repository**
2. **Create a feature branch** (`git checkout -b feature/AmazingFeature`)
3. **Commit your changes** (`git commit -m 'Add some AmazingFeature'`)
4. **Push to the branch** (`git push origin feature/AmazingFeature`)
5. **Open a Pull Request**

### Ideas for Contributions

- [ ] Add export to PDF functionality
- [ ] Integrate calendar APIs (Google Calendar, etc.)
- [ ] Add study streak tracking
- [ ] Implement pomodoro timer integration
- [ ] Add dark/light theme toggle
- [ ] Create study analytics dashboard

---

## 📝 License

This project is licensed under the MIT License - feel free to use it for personal or commercial projects.

---

## 👨‍💻 Author

**Shaswat Kureel**

- GitHub: [@yourusername](https://github.com/yourusername)
- Project Link: [https://github.com/yourusername/timetable-generator](https://github.com/yourusername/timetable-generator)

---

## 🙏 Acknowledgments

- Google Fonts for the Inter typeface
- Inspiration from modern web design trends
- The student community for feedback and suggestions

---

## 📧 Support

If you have any questions or run into issues:

- Open an [issue](https://github.com/yourusername/timetable-generator/issues)
- Star ⭐ the repository if you find it useful!

---

<div align="center">

**Looks genius, actually simple.** ✨

Made with ❤️ for students everywhere

</div>
