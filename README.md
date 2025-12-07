# Image Compressor App

A modern web application for compressing images while maintaining quality and full colors. Supports multi-file upload, files up to 100MB, and exports compressed images as a ZIP file. **Now includes PDF to JPG/PNG conversion!**

## Features

### Core Features
- 🖼️ **Multi-file Upload**: Upload and compress multiple images at once
- 📄 **PDF to Image Conversion**: Convert PDF files to JPG or PNG images
- 📦 **ZIP Download**: Download all compressed images as a single ZIP file
- 📊 **Progress Tracking**: Real-time progress for each image being compressed
- 🎨 **Quality Preservation**: Maintains image quality and full colors
- 📱 **Responsive Design**: Works on desktop and mobile devices
- 🚀 **Web Worker Support**: Faster compression using web workers

### Advanced Features
- 🎯 **Compression Presets**: Quick settings for High Quality, Balanced, or Maximum Compression
- 🎚️ **Quality Control**: Separate quality slider (10-100%) for fine-tuned compression
- 🔄 **Format Conversion**: Convert to JPEG, PNG, WebP, or preserve original format
- 👁️ **Image Preview**: Preview images before compression
- 🔍 **Before/After Comparison**: Side-by-side comparison of original and compressed images
- ⚙️ **Individual File Settings**: Override global settings for specific files
- 📐 **Custom Dimensions**: Set custom width/height with aspect ratio preservation
- 📏 **Dimension Display**: View original and compressed image dimensions
- 🎛️ **Advanced Options Panel**: Collapsible panel with additional settings

## Installation

1. Install dependencies:
```bash
npm install
```

2. Start the development server:
```bash
npm run dev
```

3. Open your browser and navigate to `http://localhost:3000`

## Build for Production

```bash
npm run build
```

The built files will be in the `dist` directory.

## Usage

### Quick Start

1. **Choose a Preset** (optional):
   - **High Quality**: Best quality, larger file size (5MB max, 95% quality, 2560px)
   - **Balanced**: Good balance of quality and size (2MB max, 92% quality, 1920px)
   - **Maximum Compression**: Smallest size, lower quality (0.5MB max, 75% quality, 1280px)

2. **Adjust Settings** (optional):
   - **Max Size**: Target file size in MB (0.1-10 MB)
   - **Quality**: Compression quality slider (10-100%)
   - **Max Dimensions**: Maximum width/height in pixels (500-4000px)
   - **Output Format**: Auto (preserve), JPEG, PNG, or WebP
   - **Advanced Options**: Click "Show Advanced" for custom dimensions and PDF settings
     - **PDF Output Format**: Choose PNG or JPEG for PDF conversions
     - **PDF Scale**: Control rendering quality (1x-4x) - higher = better quality, larger files

3. **Upload Images or PDFs**:
   - Click the upload area or drag and drop images/PDFs
   - Supports multiple images and PDFs up to 100MB each
   - Accepted formats: All image types (JPEG, PNG, WebP, GIF, etc.) and PDF files
   - PDFs will be converted to images (JPG or PNG) based on your settings
   - Click "Show Preview" to preview images before compression

4. **Customize Individual Files** (optional):
   - Click "Custom Settings" on any file to override global settings
   - Set per-file quality, format, and size limits
   - Useful for batch processing with different requirements

5. **Compress**:
   - Click "Compress Images" to start processing
   - Watch the progress bars for each image
   - View real-time compression statistics

6. **Review & Download**:
   - Click "Show Comparison" to see before/after images side-by-side
   - View file size reduction and dimension changes
   - Download individual images or all as ZIP

## Technical Details

- **Frontend**: React 18 with Vite
- **Image Compression**: browser-image-compression library
- **PDF Processing**: pdfjs-dist (Mozilla PDF.js)
- **ZIP Creation**: JSZip library
- **Styling**: Custom CSS with modern gradient design

### PDF Conversion Details

- PDFs are converted page-by-page to images
- Each page becomes a separate image file
- You can choose PNG or JPEG output format
- Scale factor (1x-4x) controls rendering resolution
- Converted images can then be compressed like regular images

## Browser Support

Works in all modern browsers that support:
- File API
- Web Workers (optional, for faster processing)
- ES6+ JavaScript

## License

MIT

