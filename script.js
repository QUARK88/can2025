const partyColors = {
    LPC: "#d71920",
    CPC: "#1a4782",
    BQ: "#87ceeb",
    NDP: "#f58220",
    GPC: "#3d9b35",
    PPC: "#6f2da8",
    OTHER: "#808080"
}
const grid = document.getElementById("grid")
async function loadData() {
    const response = await fetch("data.json")
    const ridings = await response.json()
    for (const [id, riding] of Object.entries(ridings)) {
        if (riding.x == null || riding.y == null) {
            console.warn(`Missing coordinates for ${id} (${riding.name})`)
            continue
        }

        createRiding(id, riding)
    }
    createPartyStats(ridings)
    createPieCharts(ridings)
}
function createRiding(id, riding) {
    const cell = document.createElement("div")
    cell.className = "riding"
    cell.style.gridColumn = riding.x + 1
    cell.style.gridRow = riding.y + 1
    const svg = createResultsSVG(riding.results)
    const name = document.createElement("div")
    name.className = "name"
    name.textContent = riding.name
    cell.appendChild(svg)
    cell.appendChild(name)
    cell.title = `${riding.name} (${riding.province})\n\n` + Object.entries(riding.results).sort((a, b) => b[1] - a[1]).map(([party, percentage]) => `${party}: ${percentage}%`).join("\n")
    grid.appendChild(cell)
}
function createResultsSVG(results) {
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg")
    svg.classList.add("results")
    svg.setAttribute("viewBox", "0 0 100 100")
    svg.setAttribute("xmlns", "http://www.w3.org/2000/svg")
    const rounded = roundResults(results)
    const normalOrder = createNormalOrder()
    const spiral = createSpiralOrder()
    const majority = Object.entries(results)
        .filter(([party, percentage]) => percentage > 50)
        .map(([party]) => party)[0]
    const partyPositions = new Map()
    const used = new Set()
    if (majority) {
        const amount = rounded[majority]
        const selected = spiral.slice(0, amount)
        partyPositions.set(majority, selected)
        for (const position of selected) {
            used.add(position)
        }
    }
    let normalIndex = 0
    for (const [party, amount] of Object.entries(rounded)) {
        if (party === majority) continue
        const selected = []
        while (selected.length < amount && normalIndex < normalOrder.length) {
            const position = normalOrder[normalIndex++]
            if (!used.has(position)) {
                selected.push(position)
                used.add(position)
            }
        }
        partyPositions.set(party, selected)
    }
    for (const [party, positions] of partyPositions) {
        if (!positions.length) continue
        const path = createPartyPath(positions)
        path.setAttribute(
            "fill",
            partyColors[party] || partyColors.OTHER
        )
        svg.appendChild(path)
    }
    return svg
}
function roundResults(results) {
    const entries = Object.entries(results)
    const rounded = {}
    const remainders = []
    let total = 0
    for (let i = 0; i < entries.length; i++) {
        const [party, percentage] = entries[i]
        const floor = Math.floor(percentage)
        rounded[party] = floor
        total += floor
        remainders.push({ party, remainder: percentage - floor, index: i })
    }
    let difference = 100 - total
    if (difference > 0) {
        remainders.sort((a, b) => {
            if (b.remainder !== a.remainder) {
                return b.remainder - a.remainder
            }
            return a.index - b.index
        })
        for (let i = 0; i < difference; i++) { rounded[remainders[i % remainders.length].party]++ }
    } else if (difference < 0) {
        remainders.sort((a, b) => {
            if (a.remainder !== b.remainder) { return a.remainder - b.remainder }
            return a.index - b.index
        })
        for (let i = 0; i < -difference; i++) {
            const party = remainders[i % remainders.length].party
            if (rounded[party] > 0) { rounded[party]-- } else { i-- }
        }
    }
    return rounded
}
function createNormalOrder() {
    const positions = []
    for (let y = 9; y >= 0; y--) {
        if ((9 - y) % 2 === 0) {
            for (let x = 0; x < 10; x++) {
                positions.push(`${x},${y}`)
            }
        } else {
            for (let x = 9; x >= 0; x--) {
                positions.push(`${x},${y}`)
            }
        }
    }
    return positions
}
function createSpiralOrder() {
    const positions = []
    let left = 0
    let right = 9
    let top = 0
    let bottom = 9
    let x = 0
    let y = 9
    positions.push(`${x},${y}`)
    while (positions.length < 100) {
        while (x < right) {
            x++
            positions.push(`${x},${y}`)
        }
        bottom = y - 1
        while (y > top) {
            y--
            positions.push(`${x},${y}`)
        }
        right = x - 1
        while (x > left) {
            x--
            positions.push(`${x},${y}`)
        }
        top = y + 1
        while (y < bottom) {
            y++
            positions.push(`${x},${y}`)
        }
        left = x + 1
        if (positions.length >= 100) break
    }
    return positions.slice(0, 100)
}
function createPartyPath(positions) {
    const path = document.createElementNS("http://www.w3.org/2000/svg", "path")
    let d = ""
    for (const position of positions) {
        const [x, y] = position.split(",").map(Number)
        const px = x * 10
        const py = y * 10
        d += `M${px} ${py}h10v10H${px}Z`
    }
    path.setAttribute("d", d)
    return path
}
loadData().catch(error => {
    console.error("Could not load data.json:", error)
})
function createPartyStats(ridings) {
    const stats = {}
    for (const riding of Object.values(ridings)) {
        const results = riding.results
        let winner = null
        let winningPercentage = -1
        for (const [party, percentage] of Object.entries(results)) {
            if (percentage > winningPercentage) {
                winner = party
                winningPercentage = percentage
            }
        }
        for (const [party, percentage] of Object.entries(results)) {
            const normalizedParty = party === "OTHER" ? "OTHER" : party
            if (!stats[normalizedParty]) { stats[normalizedParty] = { seats: 0, votes: 0 } }
            stats[normalizedParty].votes += percentage
            if (party === winner) { stats[normalizedParty].seats++ }
        }
    }
    const totalVotes = Object.values(stats).reduce((sum, party) => sum + party.votes, 0)
    const partyVotes = document.getElementById("partyVotes")
    const parties = Object.entries(stats).sort((a, b) => {
        if (b[1].seats !== a[1].seats) { return b[1].seats - a[1].seats }
        return b[1].votes - a[1].votes
    })
    for (const [party, data] of parties) {
        const partyElement = document.createElement("div")
        partyElement.className = "party"
        partyElement.id = party.toLowerCase()
        const color = document.createElement("div")
        color.className = "partyColor"
        color.textContent = party === "OTHER" ? "O" : party[0]
        color.style.backgroundColor = partyColors[party] || partyColors.OTHER
        const info = document.createElement("div")
        info.className = "partyInfo"
        const leadership = document.createElement("div")
        leadership.className = "partyLeadership"
        leadership.innerHTML = getPartyName(party)
        const seats = document.createElement("div")
        seats.className = "partySeats"
        const percentage = totalVotes ? data.votes / totalVotes * 100 : 0
        seats.textContent = `${data.seats} ${data.seats === 1 ? "seat" : "seats"} (${percentage.toFixed(2)}%)`
        info.appendChild(leadership)
        info.appendChild(seats)
        partyElement.appendChild(color)
        partyElement.appendChild(info)
        partyVotes.appendChild(partyElement)
    }
}
function getPartyName(party) {
    const names = {
        LPC: "Mark Carney's <b>Liberal Party</b>",
        CPC: "Pierre Poilievre's <b>Conservative Party</b>",
        BQ: "Yves-François Blanchet's <b>Bloc Québécois</b>",
        NDP: "Jagmeet Singh's <b>New Democratic Party</b>",
        GPC: "Elizabeth May's <b>Green Party</b>",
        PPC: "Maxime Bernier's <b>People's Party</b>",
        OTHER: "<b>Independent/Other</b>"
    }
    return names[party] || party
}
function createPieCharts(ridings) {
    const stats = {}
    for (const riding of Object.values(ridings)) {
        for (const [party, percentage] of Object.entries(riding.results)) {
            if (!stats[party]) { stats[party] = { votes: 0, seats: 0 } }
            stats[party].votes += percentage
        }
        const winner = Object.entries(riding.results).sort((a, b) => b[1] - a[1])[0][0]
        if (!stats[winner]) { stats[winner] = { votes: 0, seats: 0 } }
        stats[winner].seats++
    }
    const voteData = Object.entries(stats).map(([party, data]) => [party, data.votes])
    const seatData = Object.entries(stats).map(([party, data]) => [party, data.seats])
    createPieChart(document.getElementById("voteChart"), voteData)
    createPieChart(document.getElementById("seatsChart"), seatData)
}
function createPieChart(container, data) {
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg")
    svg.setAttribute("viewBox", "0 0 100 100")
    const total = data.reduce((sum, [, value]) => sum + value, 0)
    let angle = -Math.PI / 2
    for (const [party, value] of data) {
        if (value <= 0) continue
        const sliceAngle = value / total * Math.PI * 2
        const endAngle = angle + sliceAngle
        const x1 = 50 + 50 * Math.cos(angle)
        const y1 = 50 + 50 * Math.sin(angle)
        const x2 = 50 + 50 * Math.cos(endAngle)
        const y2 = 50 + 50 * Math.sin(endAngle)
        const largeArc = sliceAngle > Math.PI ? 1 : 0
        const path = document.createElementNS("http://www.w3.org/2000/svg", "path")
        path.setAttribute("d", `M50 50 L${x1} ${y1} A50 50 0 ${largeArc} 1 ${x2} ${y2} Z`)
        path.setAttribute("fill", partyColors[party] || partyColors.OTHER)
        svg.appendChild(path)
        angle = endAngle
    }
    container.replaceChildren(svg)
}