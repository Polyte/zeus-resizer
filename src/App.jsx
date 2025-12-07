import { useState, useCallback } from 'react'
import imageCompression from 'browser-image-compression'
import JSZip from 'jszip'
import * as pdfjsLib from 'pdfjs-dist'
import './App.css'

// Set up PDF.js worker
// Use CDN for worker (more reliable in browser environment)
pdfjsLib.GlobalWorkerOptions.workerSrc = `https://cdnjs.cloudflare.com/ajax/libs/pdf.js/${pdfjsLib.version}/pdf.worker.min.js`

function App() {
  const [files, setFiles] = useState([])
  const [compressedFiles, setCompressedFiles] = useState([])
  const [isProcessing, setIsProcessing] = useState(false)
  const [progress, setProgress] = useState({})
  const [maxSizeMB, setMaxSizeMB] = useState(2)
  const [maxWidthOrHeight, setMaxWidthOrHeight] = useState(1920)
  const [useWebWorker, setUseWebWorker] = useState(true)
  const [isDragging, setIsDragging] = useState(false)
  const [quality, setQuality] = useState(0.92)
  const [outputFormat, setOutputFormat] = useState('auto')
  const [preset, setPreset] = useState('balanced')
  const [showAdvanced, setShowAdvanced] = useState(false)
  const [maintainAspectRatio, setMaintainAspectRatio] = useState(true)
  const [customWidth, setCustomWidth] = useState('')
  const [customHeight, setCustomHeight] = useState('')
  const [previewIndex, setPreviewIndex] = useState(null)
  const [fileSettings, setFileSettings] = useState({})
  const [pdfOutputFormat, setPdfOutputFormat] = useState('png') // 'png' or 'jpeg'
  const [pdfScale, setPdfScale] = useState(2) // Scale factor for PDF rendering

  const processFiles = useCallback((fileList) => {
    const selectedFiles = Array.from(fileList)
    
    // Filter image and PDF files
    const validFiles = selectedFiles.filter(file => {
      const isImage = file.type.startsWith('image/')
      const isPDF = file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf')
      
      if (!isImage && !isPDF) {
        return false
      }
      
      // Check file sizes (100MB limit)
      if (file.size > 100 * 1024 * 1024) {
        alert(`${file.name} exceeds 100MB limit and will be skipped.`)
        return false
      }
      return true
    })
    
    setFiles(prev => [...prev, ...validFiles])
  }, [])

  const handleFileSelect = useCallback((e) => {
    processFiles(e.target.files)
  }, [processFiles])

  const handleDragOver = useCallback((e) => {
    e.preventDefault()
    e.stopPropagation()
    setIsDragging(true)
  }, [])

  const handleDragLeave = useCallback((e) => {
    e.preventDefault()
    e.stopPropagation()
    setIsDragging(false)
  }, [])

  const handleDrop = useCallback((e) => {
    e.preventDefault()
    e.stopPropagation()
    setIsDragging(false)
    
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      processFiles(e.dataTransfer.files)
    }
  }, [processFiles])

  const removeFile = (index) => {
    setFiles(prev => prev.filter((_, i) => i !== index))
    setCompressedFiles(prev => prev.filter((_, i) => i !== index))
    setProgress(prev => {
      const newProgress = { ...prev }
      delete newProgress[index]
      return newProgress
    })
    setFileSettings(prev => {
      const newSettings = { ...prev }
      delete newSettings[index]
      return newSettings
    })
    if (previewIndex === index) {
      setPreviewIndex(null)
    }
  }

  const applyPreset = (presetName) => {
    setPreset(presetName)
    switch(presetName) {
      case 'high':
        setMaxSizeMB(5)
        setQuality(0.95)
        setMaxWidthOrHeight(2560)
        break
      case 'balanced':
        setMaxSizeMB(2)
        setQuality(0.92)
        setMaxWidthOrHeight(1920)
        break
      case 'maximum':
        setMaxSizeMB(0.5)
        setQuality(0.75)
        setMaxWidthOrHeight(1280)
        break
      default:
        break
    }
  }

  const getFileSettings = (index) => {
    return fileSettings[index] || {
      maxSizeMB,
      quality,
      maxWidthOrHeight,
      outputFormat,
      customWidth,
      customHeight,
      maintainAspectRatio
    }
  }

  const updateFileSetting = (index, key, value) => {
    setFileSettings(prev => ({
      ...prev,
      [index]: {
        ...getFileSettings(index),
        [key]: value
      }
    }))
  }

  const compressImages = async () => {
    if (files.length === 0) return

    setIsProcessing(true)
    setCompressedFiles([])
    const newCompressedFiles = []
    const newProgress = {}

    for (let i = 0; i < files.length; i++) {
      try {
        newProgress[i] = 0
        setProgress({ ...newProgress })

        const file = files[i]
        const isPDF = file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf')
        
        if (isPDF) {
          // Handle PDF conversion
          newProgress[i] = 10
          setProgress({ ...newProgress })
          
          const imageFiles = await convertPdfToImages(file)
          
          newProgress[i] = 50
          setProgress({ ...newProgress })
          
          // Compress each converted image
          for (let imgIdx = 0; imgIdx < imageFiles.length; imgIdx++) {
            const imageFile = imageFiles[imgIdx]
            const settings = getFileSettings(i)
            
            // Determine output format
            let targetFormat = settings.outputFormat
            if (targetFormat === 'auto') {
              targetFormat = pdfOutputFormat === 'png' ? 'image/png' : 'image/jpeg'
            } else {
              targetFormat = `image/${targetFormat}`
            }

            // Handle custom dimensions
            let compressionOptions = {
              maxSizeMB: settings.maxSizeMB,
              useWebWorker: useWebWorker,
              initialQuality: settings.quality,
              alwaysKeepResolution: false,
              fileType: targetFormat
            }

            // Use custom dimensions if provided, otherwise use maxWidthOrHeight
            if (settings.customWidth && settings.customHeight) {
              compressionOptions.maxWidthOrHeight = Math.max(
                parseInt(settings.customWidth),
                parseInt(settings.customHeight)
              )
            } else if (settings.customWidth) {
              compressionOptions.maxWidthOrHeight = parseInt(settings.customWidth)
            } else if (settings.customHeight) {
              compressionOptions.maxWidthOrHeight = parseInt(settings.customHeight)
            } else {
              compressionOptions.maxWidthOrHeight = settings.maxWidthOrHeight
            }

            const compressedFile = await imageCompression(imageFile, {
              ...compressionOptions,
              onProgress: (progressValue) => {
                const pageProgress = 50 + (progressValue * 0.5 / imageFiles.length)
                newProgress[i] = Math.round(pageProgress)
                setProgress({ ...newProgress })
              }
            })

            // Get image dimensions for display
            let originalDimensions = null
            let compressedDimensions = null
            
            try {
              const imageUrl = URL.createObjectURL(imageFile)
              const img = new Image()
              await new Promise((resolve, reject) => {
                img.onload = resolve
                img.onerror = reject
                img.src = imageUrl
              })
              originalDimensions = { width: img.width, height: img.height }
              URL.revokeObjectURL(imageUrl)

              const compressedImageUrl = URL.createObjectURL(compressedFile)
              const compressedImg = new Image()
              await new Promise((resolve, reject) => {
                compressedImg.onload = resolve
                compressedImg.onerror = reject
                compressedImg.src = compressedImageUrl
              })
              compressedDimensions = { width: compressedImg.width, height: compressedImg.height }
              URL.revokeObjectURL(compressedImageUrl)
            } catch (err) {
              console.warn('Could not get image dimensions:', err)
            }

            newCompressedFiles.push({
              original: file,
              compressed: compressedFile,
              originalSize: file.size / imageFiles.length, // Approximate size per page
              compressedSize: compressedFile.size,
              reduction: ((1 - compressedFile.size / (file.size / imageFiles.length)) * 100).toFixed(1),
              originalDimensions,
              compressedDimensions,
              isPdfPage: true,
              pageNumber: imgIdx + 1,
              totalPages: imageFiles.length
            })
          }
          
          newProgress[i] = 100
          setProgress({ ...newProgress })
        } else {
          // Handle regular image compression
          const settings = getFileSettings(i)
          
          // Determine output format
          let targetFormat = settings.outputFormat
          if (targetFormat === 'auto') {
            const isPNG = file.type === 'image/png'
            const isWebP = file.type === 'image/webp'
            targetFormat = isPNG ? 'image/png' : isWebP ? 'image/webp' : 'image/jpeg'
          } else {
            targetFormat = `image/${targetFormat}`
          }

          // Handle custom dimensions
          let compressionOptions = {
            maxSizeMB: settings.maxSizeMB,
            useWebWorker: useWebWorker,
            initialQuality: settings.quality,
            alwaysKeepResolution: false,
            fileType: targetFormat
          }

          // Use custom dimensions if provided, otherwise use maxWidthOrHeight
          if (settings.customWidth && settings.customHeight) {
            compressionOptions.maxWidthOrHeight = Math.max(
              parseInt(settings.customWidth),
              parseInt(settings.customHeight)
            )
          } else if (settings.customWidth) {
            compressionOptions.maxWidthOrHeight = parseInt(settings.customWidth)
          } else if (settings.customHeight) {
            compressionOptions.maxWidthOrHeight = parseInt(settings.customHeight)
          } else {
            compressionOptions.maxWidthOrHeight = settings.maxWidthOrHeight
          }

          const compressedFile = await imageCompression(file, {
            ...compressionOptions,
            onProgress: (progressValue) => {
              newProgress[i] = Math.round(progressValue)
              setProgress({ ...newProgress })
            }
          })

          // Preserve original filename with extension
          const originalName = file.name
          const nameWithoutExt = originalName.substring(0, originalName.lastIndexOf('.')) || originalName
          const compressedExt = compressedFile.type === 'image/png' ? '.png' : 
                               compressedFile.type === 'image/webp' ? '.webp' : '.jpg'
          
          // Create a new File object with the correct name
          const namedCompressedFile = new File(
            [compressedFile],
            `${nameWithoutExt}_compressed${compressedExt}`,
            { type: compressedFile.type }
          )

          // Get image dimensions for display
          let originalDimensions = null
          let compressedDimensions = null
          
          try {
            const imageUrl = URL.createObjectURL(file)
            const img = new Image()
            await new Promise((resolve, reject) => {
              img.onload = resolve
              img.onerror = reject
              img.src = imageUrl
            })
            originalDimensions = { width: img.width, height: img.height }
            URL.revokeObjectURL(imageUrl)

            const compressedImageUrl = URL.createObjectURL(compressedFile)
            const compressedImg = new Image()
            await new Promise((resolve, reject) => {
              compressedImg.onload = resolve
              compressedImg.onerror = reject
              compressedImg.src = compressedImageUrl
            })
            compressedDimensions = { width: compressedImg.width, height: compressedImg.height }
            URL.revokeObjectURL(compressedImageUrl)
          } catch (err) {
            console.warn('Could not get image dimensions:', err)
          }

          newCompressedFiles.push({
            original: file,
            compressed: namedCompressedFile,
            originalSize: file.size,
            compressedSize: compressedFile.size,
            reduction: ((1 - compressedFile.size / file.size) * 100).toFixed(1),
            originalDimensions,
            compressedDimensions
          })

          newProgress[i] = 100
          setProgress({ ...newProgress })
        }
      } catch (error) {
        console.error(`Error processing ${files[i].name}:`, error)
        newProgress[i] = -1 // Error state
        setProgress({ ...newProgress })
      }
    }

    setCompressedFiles(newCompressedFiles)
    setIsProcessing(false)
  }

  const downloadZip = async () => {
    if (compressedFiles.length === 0) return

    const zip = new JSZip()
    
    compressedFiles.forEach((item) => {
      if (item.compressed) {
        zip.file(item.compressed.name, item.compressed)
      }
    })

    const blob = await zip.generateAsync({ type: 'blob' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = 'compressed_images.zip'
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
    URL.revokeObjectURL(url)
  }

  const downloadSingle = (item) => {
    const url = URL.createObjectURL(item.compressed)
    const link = document.createElement('a')
    link.href = url
    link.download = item.compressed.name
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
    URL.revokeObjectURL(url)
  }

  const convertPdfToImage = async (pdfFile, pageNumber, scale = pdfScale) => {
    try {
      const arrayBuffer = await pdfFile.arrayBuffer()
      const pdf = await pdfjsLib.getDocument({ data: arrayBuffer }).promise
      
      // Get the specified page (1-indexed)
      const page = await pdf.getPage(pageNumber)
      
      // Set up viewport with scale
      const viewport = page.getViewport({ scale })
      
      // Create canvas
      const canvas = document.createElement('canvas')
      const context = canvas.getContext('2d')
      canvas.height = viewport.height
      canvas.width = viewport.width
      
      // Render PDF page to canvas
      await page.render({
        canvasContext: context,
        viewport: viewport
      }).promise
      
      // Convert canvas to blob
      return new Promise((resolve, reject) => {
        canvas.toBlob((blob) => {
          if (blob) {
            const mimeType = pdfOutputFormat === 'png' ? 'image/png' : 'image/jpeg'
            const fileExtension = pdfOutputFormat === 'png' ? '.png' : '.jpg'
            const fileName = pdfFile.name.replace(/\.pdf$/i, '')
            const newFile = new File(
              [blob],
              `${fileName}_page_${pageNumber}${fileExtension}`,
              { type: mimeType }
            )
            resolve(newFile)
          } else {
            reject(new Error('Failed to convert canvas to blob'))
          }
        }, pdfOutputFormat === 'png' ? 'image/png' : 'image/jpeg', 0.95)
      })
    } catch (error) {
      console.error('Error converting PDF to image:', error)
      throw error
    }
  }

  const convertPdfToImages = async (pdfFile) => {
    try {
      const arrayBuffer = await pdfFile.arrayBuffer()
      const pdf = await pdfjsLib.getDocument({ data: arrayBuffer }).promise
      const numPages = pdf.numPages
      
      const imageFiles = []
      
      // Convert each page
      for (let pageNum = 1; pageNum <= numPages; pageNum++) {
        const imageFile = await convertPdfToImage(pdfFile, pageNum)
        imageFiles.push(imageFile)
      }
      
      return imageFiles
    } catch (error) {
      console.error('Error converting PDF pages:', error)
      throw error
    }
  }

  const formatFileSize = (bytes) => {
    if (bytes === 0) return '0 Bytes'
    const k = 1024
    const sizes = ['Bytes', 'KB', 'MB', 'GB']
    const i = Math.floor(Math.log(bytes) / Math.log(k))
    return Math.round((bytes / Math.pow(k, i)) * 100) / 100 + ' ' + sizes[i]
  }

  return (
    <div className="app">
      <div className="container">
        <header className="header">
          <h1>Image Compressor</h1>
          <p>Reduce image size while maintaining quality and full colors. Convert PDFs to JPG or PNG.</p>
        </header>

        <div className="settings-panel">
          <div className="settings-header">
            <h2>Compression Settings</h2>
            <button
              className="btn-toggle"
              onClick={() => setShowAdvanced(!showAdvanced)}
            >
              {showAdvanced ? 'Hide' : 'Show'} Advanced
            </button>
          </div>

          <div className="presets">
            <label>Presets:</label>
            <div className="preset-buttons">
              <button
                className={`preset-btn ${preset === 'high' ? 'active' : ''}`}
                onClick={() => applyPreset('high')}
              >
                High Quality
              </button>
              <button
                className={`preset-btn ${preset === 'balanced' ? 'active' : ''}`}
                onClick={() => applyPreset('balanced')}
              >
                Balanced
              </button>
              <button
                className={`preset-btn ${preset === 'maximum' ? 'active' : ''}`}
                onClick={() => applyPreset('maximum')}
              >
                Maximum Compression
              </button>
            </div>
          </div>

          <div className="settings-grid">
            <div className="setting-item">
              <label htmlFor="maxSizeMB">
                Max Size (MB): {maxSizeMB}
              </label>
              <input
                id="maxSizeMB"
                type="range"
                min="0.1"
                max="10"
                step="0.1"
                value={maxSizeMB}
                onChange={(e) => setMaxSizeMB(parseFloat(e.target.value))}
              />
            </div>
            <div className="setting-item">
              <label htmlFor="quality">
                Quality: {Math.round(quality * 100)}%
              </label>
              <input
                id="quality"
                type="range"
                min="0.1"
                max="1"
                step="0.01"
                value={quality}
                onChange={(e) => setQuality(parseFloat(e.target.value))}
              />
            </div>
            <div className="setting-item">
              <label htmlFor="maxWidthOrHeight">
                Max Width/Height (px): {maxWidthOrHeight}
              </label>
              <input
                id="maxWidthOrHeight"
                type="range"
                min="500"
                max="4000"
                step="100"
                value={maxWidthOrHeight}
                onChange={(e) => setMaxWidthOrHeight(parseInt(e.target.value))}
              />
            </div>
            <div className="setting-item">
              <label htmlFor="outputFormat">Output Format:</label>
              <select
                id="outputFormat"
                value={outputFormat}
                onChange={(e) => setOutputFormat(e.target.value)}
              >
                <option value="auto">Auto (preserve original)</option>
                <option value="jpeg">JPEG</option>
                <option value="png">PNG</option>
                <option value="webp">WebP</option>
              </select>
            </div>
            <div className="setting-item">
              <label>
                <input
                  type="checkbox"
                  checked={useWebWorker}
                  onChange={(e) => setUseWebWorker(e.target.checked)}
                />
                Use Web Worker (faster)
              </label>
            </div>
          </div>

          {showAdvanced && (
            <div className="advanced-settings">
              <h3>Advanced Options</h3>
              <div className="settings-grid">
                <div className="setting-item">
                  <label>
                    <input
                      type="checkbox"
                      checked={maintainAspectRatio}
                      onChange={(e) => setMaintainAspectRatio(e.target.checked)}
                    />
                    Maintain Aspect Ratio
                  </label>
                </div>
                <div className="setting-item">
                  <label htmlFor="customWidth">Custom Width (px):</label>
                  <input
                    id="customWidth"
                    type="number"
                    min="100"
                    max="8000"
                    value={customWidth}
                    onChange={(e) => setCustomWidth(e.target.value)}
                    placeholder="Auto"
                  />
                </div>
                <div className="setting-item">
                  <label htmlFor="customHeight">Custom Height (px):</label>
                  <input
                    id="customHeight"
                    type="number"
                    min="100"
                    max="8000"
                    value={customHeight}
                    onChange={(e) => setCustomHeight(e.target.value)}
                    placeholder="Auto"
                  />
                </div>
                <div className="setting-item">
                  <label htmlFor="pdfOutputFormat">PDF Output Format:</label>
                  <select
                    id="pdfOutputFormat"
                    value={pdfOutputFormat}
                    onChange={(e) => setPdfOutputFormat(e.target.value)}
                  >
                    <option value="png">PNG</option>
                    <option value="jpeg">JPEG</option>
                  </select>
                </div>
                <div className="setting-item">
                  <label htmlFor="pdfScale">
                    PDF Scale: {pdfScale}x
                  </label>
                  <input
                    id="pdfScale"
                    type="range"
                    min="1"
                    max="4"
                    step="0.5"
                    value={pdfScale}
                    onChange={(e) => setPdfScale(parseFloat(e.target.value))}
                  />
                  <small style={{ color: '#666', fontSize: '0.85rem' }}>
                    Higher scale = better quality, larger file size
                  </small>
                </div>
              </div>
            </div>
          )}
        </div>

        <div className="upload-section">
          <div 
            className={`upload-area ${isDragging ? 'dragging' : ''}`}
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            onDrop={handleDrop}
          >
            <input
              type="file"
              id="fileInput"
              multiple
              accept="image/*,application/pdf"
              onChange={handleFileSelect}
              style={{ display: 'none' }}
            />
            <label htmlFor="fileInput" className="upload-label">
              <div className="upload-icon">📁</div>
              <div className="upload-text">
                <strong>Click to upload</strong> or drag and drop
              </div>
              <div className="upload-hint">
                Supports multiple images and PDFs up to 100MB each
              </div>
            </label>
          </div>
        </div>

        {files.length > 0 && (
          <div className="files-section">
            <div className="section-header">
              <h2>Selected Files ({files.length})</h2>
              <button
                className="btn btn-primary"
                onClick={compressImages}
                disabled={isProcessing}
              >
                {isProcessing ? 'Compressing...' : 'Compress Images'}
              </button>
            </div>

            <div className="files-list">
              {files.map((file, index) => {
                const settings = getFileSettings(index)
                const hasCustomSettings = fileSettings[index] !== undefined
                const isPDF = file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf')
                return (
                  <div key={index} className="file-item">
                    <div className="file-info">
                      <div className="file-header">
                        <div className="file-name">
                          {file.name}
                          {isPDF && <span style={{ marginLeft: '8px', color: '#667eea', fontSize: '0.85rem' }}>(PDF)</span>}
                        </div>
                        {hasCustomSettings && (
                          <span className="custom-settings-badge">Custom Settings</span>
                        )}
                      </div>
                      <div className="file-size">{formatFileSize(file.size)}</div>
                      {isPDF && (
                        <div style={{ fontSize: '0.85rem', color: '#666', marginTop: '4px' }}>
                          Will be converted to {pdfOutputFormat.toUpperCase()} images (scale: {pdfScale}x)
                        </div>
                      )}
                      {progress[index] !== undefined && progress[index] >= 0 && (
                        <div className="progress-bar">
                          <div
                            className="progress-fill"
                            style={{ width: `${progress[index]}%` }}
                          />
                          <span className="progress-text">{progress[index]}%</span>
                        </div>
                      )}
                      {progress[index] === -1 && (
                        <div className="error-message">Compression failed</div>
                      )}
                      <button
                        className="btn-preview"
                        onClick={() => setPreviewIndex(previewIndex === index ? null : index)}
                      >
                        {previewIndex === index ? 'Hide' : 'Show'} Preview
                      </button>
                      {previewIndex === index && !isPDF && (
                        <div className="preview-container">
                          <img
                            src={URL.createObjectURL(file)}
                            alt="Preview"
                            className="preview-image"
                            onLoad={(e) => {
                              // Cleanup will happen when component unmounts or preview closes
                            }}
                          />
                        </div>
                      )}
                      {previewIndex === index && isPDF && (
                        <div className="preview-container" style={{ padding: '12px', background: '#f0f0f0' }}>
                          <div style={{ color: '#666', fontSize: '0.9rem' }}>
                            PDF preview not available. The PDF will be converted to {pdfOutputFormat.toUpperCase()} images when you compress.
                          </div>
                        </div>
                      )}
                      <button
                        className="btn-settings"
                        onClick={() => {
                          const newSettings = { ...fileSettings }
                          if (newSettings[index]) {
                            delete newSettings[index]
                          } else {
                            newSettings[index] = {
                              maxSizeMB,
                              quality,
                              maxWidthOrHeight,
                              outputFormat,
                              customWidth,
                              customHeight,
                              maintainAspectRatio
                            }
                          }
                          setFileSettings(newSettings)
                        }}
                      >
                        {hasCustomSettings ? 'Reset' : 'Custom'} Settings
                      </button>
                      {hasCustomSettings && (
                        <div className="custom-settings-panel">
                          <div className="setting-item">
                            <label>Max Size (MB): {settings.maxSizeMB}</label>
                            <input
                              type="range"
                              min="0.1"
                              max="10"
                              step="0.1"
                              value={settings.maxSizeMB}
                              onChange={(e) => updateFileSetting(index, 'maxSizeMB', parseFloat(e.target.value))}
                            />
                          </div>
                          <div className="setting-item">
                            <label>Quality: {Math.round(settings.quality * 100)}%</label>
                            <input
                              type="range"
                              min="0.1"
                              max="1"
                              step="0.01"
                              value={settings.quality}
                              onChange={(e) => updateFileSetting(index, 'quality', parseFloat(e.target.value))}
                            />
                          </div>
                          <div className="setting-item">
                            <label>Format:</label>
                            <select
                              value={settings.outputFormat}
                              onChange={(e) => updateFileSetting(index, 'outputFormat', e.target.value)}
                            >
                              <option value="auto">Auto</option>
                              <option value="jpeg">JPEG</option>
                              <option value="png">PNG</option>
                              <option value="webp">WebP</option>
                            </select>
                          </div>
                        </div>
                      )}
                    </div>
                    <button
                      className="btn-remove"
                      onClick={() => removeFile(index)}
                    >
                      ✕
                    </button>
                  </div>
                )
              })}
            </div>
          </div>
        )}

        {compressedFiles.length > 0 && (
          <div className="results-section">
            <div className="section-header">
              <h2>Compressed Files ({compressedFiles.length})</h2>
              <button
                className="btn btn-success"
                onClick={downloadZip}
              >
                Download All as ZIP
              </button>
            </div>

            <div className="results-list">
              {compressedFiles.map((item, index) => (
                <div key={index} className="result-item">
                  <div className="result-info">
                    <div className="result-name">
                      {item.compressed.name}
                      {item.isPdfPage && (
                        <span style={{ marginLeft: '8px', color: '#667eea', fontSize: '0.85rem' }}>
                          (Page {item.pageNumber} of {item.totalPages})
                        </span>
                      )}
                    </div>
                    <div className="result-stats">
                      <span className="original-size">
                        Original: {formatFileSize(item.originalSize)}
                      </span>
                      <span className="compressed-size">
                        Compressed: {formatFileSize(item.compressedSize)}
                      </span>
                      <span className="reduction">
                        Reduced: {item.reduction}%
                      </span>
                    </div>
                    {item.originalDimensions && (
                      <div className="dimensions-info">
                        <span>Original: {item.originalDimensions.width} × {item.originalDimensions.height}px</span>
                        <span>Compressed: {item.compressedDimensions.width} × {item.compressedDimensions.height}px</span>
                      </div>
                    )}
                    <button
                      className="btn-preview"
                      onClick={() => {
                        if (previewIndex === `result-${index}`) {
                          setPreviewIndex(null)
                        } else {
                          setPreviewIndex(`result-${index}`)
                        }
                      }}
                    >
                      {previewIndex === `result-${index}` ? 'Hide' : 'Show'} Comparison
                    </button>
                    {previewIndex === `result-${index}` && (
                      <div className="comparison-container">
                        <div className="comparison-item">
                          <div className="comparison-label">
                            {item.isPdfPage ? `PDF Page ${item.pageNumber}` : 'Original'}
                          </div>
                          {item.isPdfPage ? (
                            <div style={{ padding: '20px', background: '#f0f0f0', borderRadius: '6px', textAlign: 'center' }}>
                              <div style={{ color: '#666' }}>PDF page converted to image</div>
                            </div>
                          ) : (
                            <img
                              src={URL.createObjectURL(item.original)}
                              alt="Original"
                              className="comparison-image"
                            />
                          )}
                          <div className="comparison-stats">
                            {formatFileSize(item.originalSize)} • {item.originalDimensions?.width || '?'} × {item.originalDimensions?.height || '?'}px
                          </div>
                        </div>
                        <div className="comparison-arrow">→</div>
                        <div className="comparison-item">
                          <div className="comparison-label">Compressed</div>
                          <img
                            src={URL.createObjectURL(item.compressed)}
                            alt="Compressed"
                            className="comparison-image"
                          />
                          <div className="comparison-stats">
                            {formatFileSize(item.compressedSize)} • {item.compressedDimensions?.width || '?'} × {item.compressedDimensions?.height || '?'}px
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                  <button
                    className="btn btn-download"
                    onClick={() => downloadSingle(item)}
                  >
                    Download
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

export default App

