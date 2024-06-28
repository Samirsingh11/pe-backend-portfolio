import numpy as np
import matplotlib.pyplot as plt
from sklearn.preprocessing import MinMaxScaler, StandardScaler, RobustScaler


np.random.seed(42)
data = np.random.normal(loc=10, scale=5, size=(100, 2))
outliers = np.random.normal(loc=40, scale=10, size=(10, 2))
data = np.vstack([data, outliers])


min_max_scaler = MinMaxScaler()
z_score_scaler = StandardScaler()
robust_scaler = RobustScaler()

data_min_max_scaled = min_max_scaler.fit_transform(data)
data_z_score_scaled = z_score_scaler.fit_transform(data)
data_robust_scaled = robust_scaler.fit_transform(data)

fig, axs = plt.subplots(2, 2, figsize=(12, 12))


axs[0, 0].scatter(data[:, 0], data[:, 1], label='Original Data')
axs[0, 0].set_title('Original Data')


axs[0, 1].scatter(data_min_max_scaled[:, 0], data_min_max_scaled[:, 1], label='Min-Max Scaled Data')
axs[0, 1].set_title('Min-Max Scaling')


axs[1, 0].scatter(data_z_score_scaled[:, 0], data_z_score_scaled[:, 1], label='Z-Score Scaled Data')
axs[1, 0].set_title('Z-score Standardization')


axs[1, 1].scatter(data_robust_scaled[:, 0], data_robust_scaled[:, 1], label='Robust Scaled Data')
axs[1, 1].set_title('Robust Scaling')

plt.tight_layout()
plt.show()

