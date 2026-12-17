import 'dotenv/config'
import cors from 'cors'
import express from 'express'
import helmet from 'helmet'
import morgan from 'morgan'

const app = express()
const port = Number(process.env.PORT) || 5000

app.use(helmet())
app.use(cors({ origin: process.env.CLIENT_URL || 'http://localhost:5173' }))
app.use(morgan('dev'))
app.use(express.json())

app.get('/api/health', (req, res) => {
  res.status(200).json({
    success: true,
    data: {
      status: 'ok',
      message: 'Hotel Booking API is running',
    },
  })
})

app.use((req, res) => {
  res.status(404).json({
    success: false,
    error: {
      code: 'NOT_FOUND',
      message: 'Route not found',
      details: [],
    },
  })
})

app.use((error, req, res, next) => {
  const status = error.statusCode || error.status || 500
  const isServerError = status >= 500

  res.status(status).json({
    success: false,
    error: {
      code: error.code || (status === 400 ? 'BAD_REQUEST' : 'INTERNAL_SERVER_ERROR'),
      message: isServerError ? 'An unexpected server error occurred' : error.message,
      details: Array.isArray(error.details) ? error.details : [],
    },
  })
})

app.listen(port, () => {
  console.log(`Hotel Booking API listening on port ${port}`)
})
