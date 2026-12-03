// The data: everything on the page is drawn from this array
const poll = [
  { name: "JavaScript", votes: 12 },
  { name: "Python", votes: 9 },
  { name: "TypeScript", votes: 7 },
  { name: "Java", votes: 5 },
  { name: "C#", votes: 4 },
];

// Step 1
const form = document.querySelector("#poll-form");
const input = document.querySelector("#option-input");
const list = document.querySelector("#poll-list");
const total = document.querySelector("#total");
const leaderName = document.querySelector("#leader-name");
const leaderShare = document.querySelector("#leader-share");
const typeSelect = document.querySelector("#chart-type");

// Step 2
function createButton(className, text) {
  const button = document.createElement("button");
  button.type = "button";
  button.className = className;
  button.textContent = text;
  return button;
}

function createItem(option, index, best) {
  const li = document.createElement("li");
  li.dataset.index = index;
  li.classList.toggle("leader", best > 0 && option.votes === best);

  const span = document.createElement("span");
  span.textContent = `${option.name}: ${option.votes}`;
  li.append(span, createButton("vote", "+1"), createButton("delete", "Delete"));
  return li;
}

function render() {
  const best = Math.max(0, ...poll.map((o) => o.votes));
  const sum = poll.reduce((n, o) => n + o.votes, 0);
  const leaders = poll.filter((o) => best > 0 && o.votes === best);

  list.replaceChildren(...poll.map((o, i) => createItem(o, i, best)));
  total.textContent = sum;
  leaderName.textContent = leaders.map((o) => o.name).join(", ") || "–";
  leaderShare.textContent = sum > 0 ? `${Math.round((best / sum) * 100)}%` : "–";

  updateChart();
  draw3d(poll, vote);
}

function vote(index) {
  poll[index].votes++;
  render();
}

// Step 3
form.addEventListener("submit", (event) => {
  event.preventDefault();
  const name = input.value.trim();
  if (name === "") return;
  poll.push({ name, votes: 0 });
  form.reset();
  render();
});

// Step 4
list.addEventListener("click", (event) => {
  const li = event.target.closest("li");
  if (!li) return;
  const index = Number(li.dataset.index);

  if (event.target.matches(".delete")) {
    poll.splice(index, 1);
  } else if (event.target.matches(".vote")) {
    poll[index].votes++;
  }
  render();
});

// Step 5
const COLORS = ["#2D2D48", "#4F87A0", "#FF555E", "#E0A43A", "#81B0C5", "#7B6FA8", "#5F9E7F"];
const chart = window.echarts?.init(document.querySelector("#chart")); // undefined when offline

function getOption(type) {
  const data = poll.map((o) => ({ name: o.name, value: o.votes }));
  const option = {
    color: COLORS,
    tooltip: {},
    toolbox: { feature: { saveAsImage: { title: "Save" } } },
    series: [{ type: type, data: data }],
  };
  if (type === "bar") {
    option.xAxis = { type: "category", data: poll.map((o) => o.name), axisLabel: { interval: 0, rotate: 25 } };
    option.yAxis = { type: "value", minInterval: 1 };
    const best = Math.max(0, ...poll.map((o) => o.votes));
    option.series[0].itemStyle = {
      borderRadius: [4, 4, 0, 0],
      color: (item) => (best > 0 && item.value === best ? "#FF555E" : "#4F87A0"),
    };
  }
  if (type === "pie") option.series[0].radius = ["35%", "55%"];
  if (type === "treemap") Object.assign(option.series[0], { roam: false, nodeClick: false, breadcrumb: { show: false } });
  return option;
}

function updateChart() {
  chart?.setOption(getOption(typeSelect.value));
}

// Step 6
typeSelect.addEventListener("change", () => {
  chart?.clear();
  updateChart();
});
window.addEventListener("resize", () => chart?.resize());

// Step 7: render() also calls draw3d
render();
