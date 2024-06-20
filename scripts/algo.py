import numpy as np
import plotly.graph_objs as go

# Define weights for each factor
wmutual_friends = 0.3
wcontacts = 0.1
wlocation = 0.2
wnew_people = 0.15
wmutual_contacts = 0.1
wgender = 0.15

# Define values for each factor
mutual_friends_count = np.array([5, 10, 15, 20, 25])
shared_contacts_count = np.array([2, 4, 6, 8, 10])
distance = np.array([1, 2, 3, 4, 5])
new_people_score = np.array([1, 0, 1, 0, 0])
mutual_contacts_score = np.array([1, 1, 2, 3, 4])
gender = np.array([1, 0, 1, 0, 1])

# Scale properties using log
scaled_mutual_friends = np.log(mutual_friends_count)
scaled_shared_contacts = np.log(shared_contacts_count)
scaled_mutual_contacts = np.log(mutual_contacts_score)

# Normalize scaled scores using z-score normalization
def z_score_normalize(scores):
    mean = np.mean(scores)
    std = np.std(scores)

    if std == 0:
        # small std no need to divide, already normalized
        normalized_scores = (scores - mean)
    else:
        normalized_scores = (scores - mean) / std

    return normalized_scores

normalized_mutual_friends = z_score_normalize(scaled_mutual_friends)
normalized_shared_contacts = z_score_normalize(scaled_shared_contacts)
normalized_mutual_contacts = z_score_normalize(scaled_mutual_contacts)

print(scaled_mutual_friends)

print(normalized_mutual_friends,
normalized_shared_contacts,
normalized_mutual_contacts)

# Calculate location score
def location_score(distance):
    if distance == 0:
        return 1
    else:
        return np.exp(-distance)

location_scores = np.array([location_score(dist) for dist in distance])

# Calculate total scores
total_scores = (
    wmutual_friends * normalized_mutual_friends +
    wcontacts * normalized_shared_contacts +
    wlocation * location_scores +
    wnew_people * new_people_score +
    wmutual_contacts * normalized_mutual_contacts +
    wgender * gender
)

users = ['User 1', 'User 2', 'User 3', 'User 4', 'User 5']

# Prepare hover text with detailed information
hover_text = []
for i in range(len(users)):
    hover_text.append((
        f'Mutual Friends: {mutual_friends_count[i]} (Normalized: {normalized_mutual_friends[i]:.2f})<br>'
        f'Shared Contacts: {shared_contacts_count[i]} (Normalized: {normalized_shared_contacts[i]:.2f})<br>'
        f'Location: {location_scores[i]:.2f}<br>'
        f'New People: {new_people_score[i]}<br>'
        f'Mutual Contacts: {mutual_contacts_score[i]} (Normalized: {normalized_mutual_contacts[i]:.2f})<br>'
        f'Gender: {gender[i]}<br>'
        f'Total Score: {total_scores[i]:.2f}'
    ))

# Create the plotly figure
fig = go.Figure()

# Add trace for total scores
fig.add_trace(go.Scatter(
    x=users,
    y=total_scores,
    mode='lines+markers',
    name='Total Score',
    text=hover_text,
    hoverinfo='text'
))

# Update layout
fig.update_layout(
    title='Total Scores with Detailed Hover Information',
    xaxis=dict(title='Users'),
    yaxis=dict(title='Total Normalized Score'),
    hovermode='closest'
)

fig.show()
