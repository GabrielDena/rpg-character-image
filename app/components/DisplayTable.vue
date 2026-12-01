<script setup lang="ts">
import type { DisplayCharacter } from '~/types/display';

defineProps<{
    tableShape: TableShape;
    seatPositions: { x: number; y: number; character: DisplayCharacter | null }[];
    standingLayout: { x: number; y: number; character: DisplayCharacter }[];
    selectedSeatIndex: number | null;
    selectedStandingId: string | null;
    isAnythingSelected: boolean;
}>();

defineEmits<{
    'click-seat': [index: number];
    'click-standing': [characterId: string];
    'click-standing-zone': [];
}>();
</script>

<template>
    <div class="absolute inset-0">
        <svg
            viewBox="0 0 1920 1080"
            class="h-full w-full"
            preserveAspectRatio="xMidYMid meet"
            xmlns="http://www.w3.org/2000/svg"
        >
            <defs>
                <radialGradient
                    id="woodGradRound"
                    cx="35%"
                    cy="30%"
                    r="70%"
                >
                    <stop
                        offset="0%"
                        stop-color="#c8915a"
                    />
                    <stop
                        offset="100%"
                        stop-color="#4a2510"
                    />
                </radialGradient>
                <linearGradient
                    id="woodGradSquare"
                    x1="0%"
                    y1="0%"
                    x2="100%"
                    y2="100%"
                >
                    <stop
                        offset="0%"
                        stop-color="#b87840"
                    />
                    <stop
                        offset="100%"
                        stop-color="#4a2510"
                    />
                </linearGradient>
                <filter
                    id="tableShadow"
                    x="-40%"
                    y="-40%"
                    width="180%"
                    height="180%"
                >
                    <feDropShadow
                        dx="0"
                        dy="15"
                        stdDeviation="25"
                        flood-color="#000000"
                        flood-opacity="0.65"
                    />
                </filter>
                <template
                    v-for="(seat, i) in seatPositions"
                    :key="`cp-${i}`"
                >
                    <clipPath :id="`seat-clip-${i}`">
                        <circle
                            :cx="seat.x"
                            :cy="seat.y"
                            :r="AVATAR_R"
                        />
                    </clipPath>
                </template>
                <template
                    v-for="(s, si) in standingLayout"
                    :key="`scp-${si}`"
                >
                    <clipPath :id="`standing-clip-${si}`">
                        <circle
                            :cx="s.x"
                            :cy="s.y"
                            :r="STANDING_R"
                        />
                    </clipPath>
                </template>
            </defs>

            <!-- Rectangle table surface -->
            <g v-if="tableShape === 'rectangle'">
                <rect
                    x="700"
                    y="425"
                    width="520"
                    height="230"
                    rx="14"
                    fill="url(#woodGradSquare)"
                    filter="url(#tableShadow)"
                />
                <rect
                    x="700"
                    y="425"
                    width="520"
                    height="230"
                    rx="14"
                    fill="none"
                    stroke="rgba(184,120,64,0.5)"
                    stroke-width="3"
                />
                <rect
                    x="710"
                    y="435"
                    width="500"
                    height="210"
                    rx="10"
                    fill="none"
                    stroke="rgba(0,0,0,0.2)"
                    stroke-width="6"
                />
            </g>

            <!-- Round table surface -->
            <circle
                v-if="tableShape === 'round'"
                :cx="TABLE_CX"
                :cy="TABLE_CY"
                r="185"
                fill="url(#woodGradRound)"
                filter="url(#tableShadow)"
            />
            <circle
                v-if="tableShape === 'round'"
                :cx="TABLE_CX"
                :cy="TABLE_CY"
                r="185"
                fill="none"
                stroke="rgba(200,145,90,0.5)"
                stroke-width="4"
            />
            <circle
                v-if="tableShape === 'round'"
                :cx="TABLE_CX"
                :cy="TABLE_CY"
                r="170"
                fill="none"
                stroke="rgba(0,0,0,0.2)"
                stroke-width="6"
            />

            <!-- Square table surface -->
            <rect
                v-if="tableShape === 'square'"
                :x="TABLE_CX - 185"
                :y="TABLE_CY - 185"
                width="370"
                height="370"
                rx="14"
                fill="url(#woodGradSquare)"
                filter="url(#tableShadow)"
            />
            <rect
                v-if="tableShape === 'square'"
                :x="TABLE_CX - 185"
                :y="TABLE_CY - 185"
                width="370"
                height="370"
                rx="14"
                fill="none"
                stroke="rgba(200,145,90,0.5)"
                stroke-width="4"
            />
            <rect
                v-if="tableShape === 'square'"
                :x="TABLE_CX - 170"
                :y="TABLE_CY - 170"
                width="340"
                height="340"
                rx="10"
                fill="none"
                stroke="rgba(0,0,0,0.2)"
                stroke-width="6"
            />

            <!-- Seat slots -->
            <g
                v-for="(seat, i) in seatPositions"
                :key="`seat-${i}`"
                :style="{
                    cursor: seat.character || isAnythingSelected ? 'pointer' : 'default',
                }"
                @click="$emit('click-seat', i)"
            >
                <!-- Selection ring -->
                <circle
                    v-if="selectedSeatIndex === i"
                    :cx="seat.x"
                    :cy="seat.y"
                    :r="AVATAR_R + 10"
                    fill="none"
                    stroke="#f59e0b"
                    stroke-width="3"
                    class="seat-selection-ring"
                />

                <!-- Empty seat ring -->
                <circle
                    v-if="!seat.character"
                    :cx="seat.x"
                    :cy="seat.y"
                    :r="AVATAR_R"
                    :fill="
                        isAnythingSelected ? 'rgba(245,158,11,0.12)' : 'rgba(30,30,40,0.55)'
                    "
                    :stroke="isAnythingSelected ? '#f59e0b' : '#4b5563'"
                    stroke-width="2"
                    stroke-dasharray="10 5"
                />

                <!-- Avatar background -->
                <circle
                    v-if="seat.character"
                    :cx="seat.x"
                    :cy="seat.y"
                    :r="AVATAR_R + 4"
                    fill="#1f2937"
                />

                <!-- Avatar image -->
                <image
                    v-if="seat.character?.avatarUrl"
                    :href="seat.character.avatarUrl"
                    :x="seat.x - AVATAR_R"
                    :y="seat.y - AVATAR_R"
                    :width="AVATAR_R * 2"
                    :height="AVATAR_R * 2"
                    :clip-path="`url(#seat-clip-${i})`"
                    preserveAspectRatio="xMidYMid slice"
                />

                <!-- Placeholder when character has no avatar -->
                <circle
                    v-else-if="seat.character"
                    :cx="seat.x"
                    :cy="seat.y"
                    :r="AVATAR_R"
                    fill="#374151"
                />

                <!-- Avatar border ring -->
                <circle
                    v-if="seat.character"
                    :cx="seat.x"
                    :cy="seat.y"
                    :r="AVATAR_R + 4"
                    fill="none"
                    stroke="rgba(255,255,255,0.25)"
                    stroke-width="2"
                />

                <!-- Character name -->
                <text
                    v-if="seat.character"
                    :x="seat.x"
                    :y="seat.y + AVATAR_R + 26"
                    text-anchor="middle"
                    font-size="22"
                    font-weight="600"
                    font-family="ui-sans-serif, system-ui, sans-serif"
                    fill="white"
                    paint-order="stroke"
                    stroke="#000000"
                    stroke-width="5"
                    stroke-linejoin="round"
                >
                    {{ seat.character.name }}
                </text>

                <!-- Transparent hitbox — last element so it sits on top of avatar image and captures all clicks -->
                <circle
                    :cx="seat.x"
                    :cy="seat.y"
                    :r="AVATAR_R + 12"
                    fill="transparent"
                    pointer-events="all"
                />
            </g>
            <!-- Standing area panel -->
            <rect
                x="1545"
                y="80"
                width="330"
                height="920"
                rx="14"
                fill="rgba(10,15,25,0.6)"
            />
            <text
                x="1710"
                y="120"
                text-anchor="middle"
                font-size="15"
                font-weight="600"
                fill="rgba(156,163,175,0.6)"
                letter-spacing="4"
                font-family="ui-sans-serif, system-ui, sans-serif"
            >
                STANDING
            </text>

            <!-- Eject zone (shown when a seat is selected) -->
            <rect
                v-if="selectedSeatIndex !== null"
                x="1545"
                y="80"
                width="330"
                height="920"
                rx="14"
                fill="rgba(245,158,11,0.06)"
                stroke="#f59e0b"
                stroke-width="1.5"
                stroke-dasharray="8 4"
                style="cursor: pointer"
                @click="$emit('click-standing-zone')"
            />

            <!-- Standing characters -->
            <g
                v-for="(s, si) in standingLayout"
                :key="`standing-${s.character.id}`"
                style="cursor: pointer"
                @click="$emit('click-standing', s.character.id)"
            >
                <!-- Selection ring -->
                <circle
                    v-if="selectedStandingId === s.character.id"
                    :cx="s.x"
                    :cy="s.y"
                    :r="STANDING_R + 10"
                    fill="none"
                    stroke="#f59e0b"
                    stroke-width="3"
                    class="seat-selection-ring"
                />

                <!-- Avatar background -->
                <circle
                    :cx="s.x"
                    :cy="s.y"
                    :r="STANDING_R + 3"
                    fill="#1f2937"
                />

                <!-- Avatar image -->
                <image
                    v-if="s.character.avatarUrl"
                    :href="s.character.avatarUrl"
                    :x="s.x - STANDING_R"
                    :y="s.y - STANDING_R"
                    :width="STANDING_R * 2"
                    :height="STANDING_R * 2"
                    :clip-path="`url(#standing-clip-${si})`"
                    preserveAspectRatio="xMidYMid slice"
                />
                <circle
                    v-else
                    :cx="s.x"
                    :cy="s.y"
                    :r="STANDING_R"
                    fill="#374151"
                />

                <!-- Border ring -->
                <circle
                    :cx="s.x"
                    :cy="s.y"
                    :r="STANDING_R + 3"
                    fill="none"
                    stroke="rgba(255,255,255,0.2)"
                    stroke-width="2"
                />

                <!-- Name -->
                <text
                    :x="s.x"
                    :y="s.y + STANDING_R + 20"
                    text-anchor="middle"
                    font-size="17"
                    font-weight="600"
                    fill="white"
                    paint-order="stroke"
                    stroke="#000"
                    stroke-width="4"
                    stroke-linejoin="round"
                    font-family="ui-sans-serif, system-ui, sans-serif"
                >
                    {{ s.character.name }}
                </text>

                <!-- Hitbox -->
                <circle
                    :cx="s.x"
                    :cy="s.y"
                    :r="STANDING_R + 14"
                    fill="transparent"
                    pointer-events="all"
                />
            </g>
        </svg>
    </div>
</template>

<style scoped>
.seat-selection-ring {
    animation: seat-pulse 1.2s ease-in-out infinite;
}

@keyframes seat-pulse {
    0%,
    100% {
        opacity: 1;
        stroke-width: 3;
    }
    50% {
        opacity: 0.4;
        stroke-width: 5;
    }
}
</style>
