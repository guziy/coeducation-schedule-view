# Coeducation Schedule View

A web application for viewing volunteer opportunities from **École Cœur à cœur** in both English and French.

## Features

- 🌐 **Bilingual Support**: Switch between English (EN) and French (FR) with instant language toggle
- 📅 **Schedule View**: View upcoming volunteer opportunities with dates and times
- 🔄 **Real-time Updates**: Fetch latest opportunities from the official WordPress API
- 📱 **Responsive Design**: Works seamlessly on desktop and mobile devices
- ⚡ **Fast Performance**: Built with Vite and Vue 3 for optimal loading times

## Technology Stack

- **Vue 3** - Progressive JavaScript framework
- **Vite** - Next-generation frontend build tool
- **CSS** - Custom styling with responsive design

## Getting Started

### Prerequisites

- Node.js (v14 or higher)
- npm or yarn

### Installation

1. Clone the repository:
```bash
git clone https://github.com/guziy/coeducation-schedule-view.git
cd coeducation-schedule-view
```

2. Install dependencies:
```bash
npm install
```

3. Start the development server:
```bash
npm run dev
```

4. Open your browser and navigate to `http://localhost:5173`

### Build for Production

```bash
npm run build
```

The built files will be in the `dist` directory.

### Deploy to GitHub Pages

This project includes a deployment script that builds the application and deploys it to GitHub Pages.

**Using the deployment script:**

```bash
chmod +x deploy.sh
./deploy.sh
```

This script will:
1. Clean the `dist` directory
2. Build the production version
3. Initialize a git repository in the dist folder
4. Commit all changes
5. Force push to the `gh-pages` branch

**Manual deployment:**

```bash
npm run build
cd dist
git init
git add -A
git commit -m 'deploy'
git push -f git@github.com:guziy/coeducation-schedule-view.git HEAD:gh-pages
cd -
```

### Preview Production Build

```bash
npm run preview
```

## Usage

- **Language Toggle**: Click the language button to switch between English and French
- **Force Reload**: Use the "Force Reload" button to fetch the latest data from the API
- **Schedule**: View all upcoming volunteer opportunities with their dates and times

## API

This application fetches data from the WordPress REST API:
- **API Endpoint**: `https://coeur-a-coeur.cssmi.qc.ca/wp-json/wp/v2/volunteer_opp`
- **Categories**: Coéducation (8) and Implication (7)

## Project Structure

```
coeducation-schedule-view/
├── src/
│   ├── api/
│   │   └── volunteerApi.js      # API integration
│   ├── utils/
│   │   └── parseOpportunity.js  # Data parsing utilities
│   ├── App.vue                  # Main application component
│   ├── main.js                  # Application entry point
│   └── style.css                # Global styles
├── index.html                   # HTML template
├── package.json                 # Project dependencies and scripts
├── vite.config.js              # Vite configuration
└── deploy.sh                   # Deployment script
```

## Development

### Available Scripts

- `npm run dev` - Start development server
- `npm run build` - Build for production
- `npm run preview` - Preview production build

## License

This project is private and proprietary to École Cœur à cœur.

## Support

For issues or questions, please visit the [GitHub Issues](https://github.com/guziy/coeducation-schedule-view/issues)
