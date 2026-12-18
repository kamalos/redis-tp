
import express from 'express'
import { MongoClient } from 'mongodb'
import redis from 'redis'
import { performance } from 'node:perf_hooks'

const URL = "https://dummyjson.com/products?limit=0"

const client = new MongoClient('mongodb://127.0.0.1:27017')
const redisClient = redis.createClient()

await client.connect()
await redisClient.connect()

redisClient.on('error', (err) => console.log('Redis Error:', err))

const db = client.db('productsDB')
const collection = db.collection('products')

const app = express()

// SEED PRODUCTS
app.get('/seed/products', async (req, res) => {
    try {
        const response = await fetch(URL)
        const data = await response.json()

        if (!response.ok) {
            throw new Error('DummyJSON API error')
        }

        const products = data.products

        const operations = products.map(product => ({
            updateOne: {
                filter: { id: product.id },
                update: { $setOnInsert: product },
                upsert: true
            }
        }))

        const result = await collection.bulkWrite(operations)

        // Delete products cache after seeding
        for await (const key of redisClient.scanIterator({
            MATCH: '/products*'
        })) {
            await redisClient.del(key)
        }

        return res.json({
            message: 'Products seeded successfully',
            total: products.length,
            inserted: result.upsertedCount
        })

    } catch (error) {
        console.log(error)
        return res.status(500).json({ error: error.message })
    }
})


// GET PRODUCTS
app.get('/products', async (req, res) => {
    const start = performance.now()

    try {
        const limit = parseInt(req.query.limit) || 10
        const skip = parseInt(req.query.skip) || 0

        // Use the complete URL as Redis key
        const key = req.originalUrl

        // Check Redis
        const cachedData = await redisClient.get(key)

        if (cachedData !== null) {
            console.log('CACHE HIT')

            const duration = (performance.now() - start).toFixed(2)

            return res.json({
                ...JSON.parse(cachedData),
                cache: 'HIT',
                duration: `${duration} ms`
            })
        }

        console.log('CACHE MISS')

        // Get products from MongoDB
        const products = await collection
            .find()
            .skip(skip)
            .limit(limit)
            .toArray()

        const total = await collection.countDocuments()

        const data = {
            products,
            total,
            limit,
            skip
        }

        // Save in Redis for 60 seconds
        await redisClient.setEx(key, 60, JSON.stringify(data))

        const duration = (performance.now() - start).toFixed(2)

        return res.json({
            ...data,
            cache: 'MISS',
            duration: `${duration} ms`
        })

    } catch (error) {
        console.log(error)
        return res.status(500).json({ error: error.message })
    }
})


app.listen(3000, () => console.log('Server started!'))
